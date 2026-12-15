import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { RingLayer, RingSlot, TriggerMode } from '../types/ring';
import { tactileAudio } from '../utils/haptics';
import { notifyOverlayClosed } from '../utils/nativeBridge';
import { BadgeIcon } from './BadgeIcon';

interface RadialRingOverlayProps {
  layers: RingLayer[];
  activeLayerIndex: number;
  onLayerChange: (index: number) => void;
  trigger: TriggerMode;
  onExecute: (slot: RingSlot, meta: { parentLabel?: string; layerName: string; selectedText: string }) => void;
  externalOpenPoint?: { x: number; y: number; nonce: number } | null;
  disabled?: boolean;
  nativeOverlayMode?: boolean;
}

interface RingSession {
  originX: number;
  originY: number;
  selectedText: string;
  clickMode: boolean;
  openedAt: number;
}

const PRIMARY_RADIUS = 104;
const SUBRING_RADIUS = 124;

// Balanced Composed Mode ergonomics:
// Dual-threshold center deadzone prevents inner-rim flicker
const ENTER_SELECT_RADIUS = 62;
const EXIT_SELECT_RADIUS = 48;
// ±6° angular hysteresis lock eliminates sector-boundary jitter
const ANGULAR_HYSTERESIS_RAD = (6 * Math.PI) / 180;
// Deliberate outer-rim push to flick into subring (NO sudden 320ms auto-open while glancing!)
const SUBRING_FLICK_THRESHOLD = 160;
// 180ms momentum grace window after entering subring so wrist momentum never misfires a child item
const SUBRING_MOMENTUM_GRACE_MS = 180;

function computeSlotPosition(index: number, total: number, radius: number, startAngleDeg = -90, sweepDeg = 360) {
  const safeTotal = Math.max(total, 1);
  let angleDeg: number;
  if (sweepDeg >= 360) {
    angleDeg = startAngleDeg + (360 / safeTotal) * index;
  } else {
    const step = safeTotal > 1 ? sweepDeg / (safeTotal - 1) : 0;
    angleDeg = startAngleDeg + step * index;
  }
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
    rad,
    deg: angleDeg,
  };
}

function normalizeAngleDiff(a: number, b: number) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

function getLabelOffset(x: number, y: number, radius: number) {
  const cos = x / radius;
  const sin = y / radius;
  if (Math.abs(cos) < 0.30) {
    return {
      left: x,
      top: sin < 0 ? y - 48 : y + 54,
      align: 'center' as const,
    };
  }
  return {
    left: cos > 0 ? x + 46 : x - 46,
    top: y + sin * 14,
    align: cos > 0 ? ('left' as const) : ('right' as const),
  };
}

export const RadialRingOverlay: React.FC<RadialRingOverlayProps> = ({
  layers,
  activeLayerIndex,
  onLayerChange,
  trigger,
  onExecute,
  externalOpenPoint,
  disabled = false,
  nativeOverlayMode = false,
}) => {
  const [session, setSession] = useState<RingSession | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [activeSubring, setActiveSubring] = useState<{
    parent: RingSlot;
    entryAngleDeg: number;
  } | null>(null);
  const [layerAnimKey, setLayerAnimKey] = useState(0);

  // Zero-React-re-render refs for native 120Hz/240Hz GPU pointer tracking
  const spotElRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, maxDist: 0 });
  const pendingSpotRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);
  const sessionRef = useRef<RingSession | null>(null);
  const hoveredRef = useRef<number | null>(null);
  const subringRef = useRef<{ parent: RingSlot; entryAngleDeg: number } | null>(null);
  const subringEnteredAtRef = useRef<number>(0);
  const altConsumedRef = useRef(false);

  sessionRef.current = session;
  hoveredRef.current = hoveredIndex;
  subringRef.current = activeSubring;

  const currentLayer = layers[activeLayerIndex] || layers[0];

  const activeSlots = useMemo(() => {
    if (activeSubring && activeSubring.parent.children) {
      return activeSubring.parent.children;
    }
    return currentLayer?.slots || [];
  }, [activeSubring, currentLayer]);

  const activePositions = useMemo(() => {
    const count = activeSlots.length;
    if (activeSubring) {
      const isArc = count <= 8 && count >= 3;
      const sweep = isArc ? Math.min(242, 35 * (count - 1) + 18) : 360;
      const startDeg = isArc ? activeSubring.entryAngleDeg - sweep / 2 : -90;
      return activeSlots.map((_, idx) => computeSlotPosition(idx, count, SUBRING_RADIUS, startDeg, sweep));
    }
    return activeSlots.map((_, idx) => computeSlotPosition(idx, count, PRIMARY_RADIUS, -90, 360));
  }, [activeSlots, activeSubring]);

  const activeSlotsRef = useRef(activeSlots);
  const activePositionsRef = useRef(activePositions);
  activeSlotsRef.current = activeSlots;
  activePositionsRef.current = activePositions;

  const closeRing = useCallback(
    (playCancelSound = false) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (playCancelSound && sessionRef.current) {
        tactileAudio.playCancel();
      }
      setSession(null);
      setHoveredIndex(null);
      setActiveSubring(null);
      if (nativeOverlayMode) {
        notifyOverlayClosed();
      }
    },
    [nativeOverlayMode]
  );

  const enterSubring = useCallback((slot: RingSlot, slotAngleDeg: number) => {
    tactileAudio.playSubring();
    subringEnteredAtRef.current = performance.now();
    setActiveSubring({ parent: slot, entryAngleDeg: slotAngleDeg });
    setHoveredIndex(null);
    setLayerAnimKey((k) => k + 1);
  }, []);

  const commitSlot = useCallback(
    (slot: RingSlot) => {
      const curSession = sessionRef.current;
      if (!curSession) return;
      tactileAudio.playCommit();
      onExecute(slot, {
        parentLabel: subringRef.current?.parent.label,
        layerName: currentLayer?.name || '默认盘',
        selectedText: curSession.selectedText,
      });
      closeRing(false);
    },
    [closeRing, currentLayer?.name, onExecute]
  );

  const openRingAt = useCallback(
    (clientX: number, clientY: number, clickMode = false) => {
      const safeX = nativeOverlayMode
        ? window.innerWidth / 2
        : Math.max(210, Math.min(window.innerWidth - 210, clientX));
      const safeY = nativeOverlayMode
        ? window.innerHeight / 2
        : Math.max(195, Math.min(window.innerHeight - 195, clientY));
      const selectedText = nativeOverlayMode ? '' : window.getSelection()?.toString().trim() || '';

      tactileAudio.playBloom();
      pointerRef.current = { x: safeX, y: safeY, maxDist: 0 };
      subringEnteredAtRef.current = 0;
      setActiveSubring(null);
      setHoveredIndex(null);
      setLayerAnimKey((k) => k + 1);
      setSession({
        originX: safeX,
        originY: safeY,
        selectedText,
        clickMode,
        openedAt: performance.now(),
      });
    },
    [nativeOverlayMode]
  );

  // Silky native 120Hz pointer tracking with dual-threshold deadzone + ±6° angular hysteresis lock
  const processPointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const cur = sessionRef.current;
      if (!cur) return;

      const dx = clientX - cur.originX;
      const dy = clientY - cur.originY;
      const dist = Math.hypot(dx, dy);

      pointerRef.current.x = clientX;
      pointerRef.current.y = clientY;
      if (dist > pointerRef.current.maxDist) {
        pointerRef.current.maxDist = dist;
      }

      // Direct GPU spotlight transform via rAF (0 React re-renders)
      const ang = Math.atan2(dy, dx);
      const maxR = subringRef.current ? SUBRING_RADIUS : PRIMARY_RADIUS;
      const clampR = Math.min(dist, maxR) * 0.66;
      pendingSpotRef.current.x = dist > 4 ? Math.cos(ang) * clampR : 0;
      pendingSpotRef.current.y = dist > 4 ? Math.sin(ang) * clampR : 0;

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          if (spotElRef.current) {
            spotElRef.current.style.transform = `translate3d(${pendingSpotRef.current.x.toFixed(1)}px, ${pendingSpotRef.current.y.toFixed(1)}px, 0)`;
          }
        });
      }

      const prevIdx = hoveredRef.current;

      // Dual-threshold center deadzone hysteresis:
      // Must move out past 62px to select; must return inside 48px to deselect
      const threshold = prevIdx === null ? ENTER_SELECT_RADIUS : EXIT_SELECT_RADIUS;
      if (dist < threshold) {
        if (prevIdx !== null) {
          setHoveredIndex(null);
        }
        return;
      }

      const positions = activePositionsRef.current;
      const slots = activeSlotsRef.current;
      let bestIdx = -1;
      let bestDiff = Infinity;
      for (let i = 0; i < positions.length; i++) {
        const diff = normalizeAngleDiff(ang, positions[i].rad);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }

      const maxAngleRad = subringRef.current ? (40 * Math.PI) / 180 : Math.PI;
      let nextIdx: number | null = bestDiff <= maxAngleRad ? bestIdx : null;

      // ±6° Angular Hysteresis Lock: stay locked on current slice unless cursor clearly crosses boundary
      if (
        prevIdx !== null &&
        nextIdx !== null &&
        prevIdx !== nextIdx &&
        positions[prevIdx]
      ) {
        const currentDiff = normalizeAngleDiff(ang, positions[prevIdx].rad);
        if (currentDiff - bestDiff < ANGULAR_HYSTERESIS_RAD) {
          nextIdx = prevIdx;
        }
      }

      if (nextIdx !== prevIdx) {
        setHoveredIndex(nextIdx);
        if (nextIdx !== null) {
          tactileAudio.playTick(subringRef.current ? 740 : 640);
        }
      }

      // Deliberate outer-rim push enters sub-ring (NO annoying auto-open while glancing!)
      if (!subringRef.current && nextIdx !== null && dist >= SUBRING_FLICK_THRESHOLD && !cur.clickMode) {
        const slot = slots[nextIdx];
        if (slot?.kind === 'subring' && slot.children?.length) {
          enterSubring(slot, positions[nextIdx].deg);
        }
      }
    },
    [enterSubring]
  );

  // Dual-Mode Release Handler:
  // - Tap Alt+Click without dragging out (maxDist < 62px) -> STAY OPEN in calm click-select mode!
  // - Drag out onto a block & release -> execute immediately (or open subring for calm clicking)
  // - Drag out and pull back to center X & release -> cancel cleanly
  const processPointerRelease = useCallback(() => {
    const cur = sessionRef.current;
    if (!cur || cur.clickMode) return;

    const now = performance.now();
    const idx = hoveredRef.current;
    const slots = activeSlotsRef.current;
    const positions = activePositionsRef.current;

    // 1. User tapped Alt+LeftClick without dragging out -> keep wheel calmly open for click selection!
    if (pointerRef.current.maxDist < ENTER_SELECT_RADIUS && !subringRef.current) {
      setSession((prev) => (prev ? { ...prev, clickMode: true } : null));
      return;
    }

    // 2. Momentum grace window right after flicking into subring -> stay open for calm click selection
    if (subringRef.current && now - subringEnteredAtRef.current < SUBRING_MOMENTUM_GRACE_MS) {
      setSession((prev) => (prev ? { ...prev, clickMode: true } : null));
      return;
    }

    if (idx !== null && slots[idx]) {
      const targetSlot = slots[idx];
      const pos = positions[idx];
      // Releasing on a sub-ring block opens it calmly in click-select mode
      if (targetSlot.kind === 'subring' && targetSlot.children?.length && !subringRef.current) {
        setSession((prev) => (prev ? { ...prev, clickMode: true } : null));
        enterSubring(targetSlot, pos.deg);
        return;
      }
      commitSlot(targetSlot);
    } else {
      // User dragged out then deliberately pulled back to center X -> cancel cleanly
      closeRing(true);
    }
  }, [closeRing, commitSlot, enterSubring]);

  const processWheel = useCallback(
    (deltaY: number) => {
      if (!sessionRef.current) return;
      if (layers.length <= 1) return;

      if (subringRef.current) {
        setActiveSubring(null);
        setHoveredIndex(null);
        setLayerAnimKey((k) => k + 1);
        tactileAudio.playTick(540);
        return;
      }

      const delta = deltaY > 0 ? 1 : -1;
      const nextLayer = (activeLayerIndex + delta + layers.length) % layers.length;
      tactileAudio.playTick(delta > 0 ? 720 : 600);
      setHoveredIndex(null);
      setLayerAnimKey((k) => k + 1);
      onLayerChange(nextLayer);
    },
    [activeLayerIndex, layers.length, onLayerChange]
  );

  // Zero-parsing PostWebMessageAsJson bridge from Native C# Host (NO ExecuteScriptAsync!)
  useEffect(() => {
    if (!nativeOverlayMode) return;
    const webview = window.chrome?.webview;
    if (!webview) return;

    const onHostMsg = (ev: { data: unknown }) => {
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (!msg || typeof msg !== 'object') return;
        const m = msg as { type?: string; x?: number; y?: number; deltaY?: number };
        if (m.type === 'native_open') {
          openRingAt(m.x ?? window.innerWidth / 2, m.y ?? window.innerHeight / 2, false);
          window.chrome?.webview?.postMessage({ type: 'overlay_opened_ack', x: m.x, y: m.y });
        } else if (m.type === 'native_up') {
          processPointerRelease();
        } else if (m.type === 'native_wheel') {
          processWheel(m.deltaY ?? 0);
        } else if (m.type === 'native_cancel') {
          closeRing(false);
        }
      } catch (err) {
        window.chrome?.webview?.postMessage({ type: 'js_error', message: String(err) });
      }
    };

    webview.addEventListener('message', onHostMsg);
    webview.postMessage({ type: 'js_listener_ready' });
    return () => webview.removeEventListener('message', onHostMsg);
  }, [closeRing, nativeOverlayMode, openRingAt, processPointerRelease, processWheel]);

  useEffect(() => {
    if (!externalOpenPoint) return;
    openRingAt(externalOpenPoint.x, externalOpenPoint.y, true);
  }, [externalOpenPoint, openRingAt]);

  // Browser / Studio global pointer & keyboard listeners
  useEffect(() => {
    if (disabled || nativeOverlayMode) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (sessionRef.current?.clickMode) {
        if (performance.now() - sessionRef.current.openedAt < 140) return;
        const target = e.target as HTMLElement | null;
        if (!target?.closest('[data-aura-ring-interactive="true"]')) {
          closeRing(true);
        }
        return;
      }

      const matchAltLeft = trigger === 'alt-left' && e.altKey && e.button === 0;
      const matchAltRight = trigger === 'alt-right' && e.altKey && e.button === 2;
      const matchMiddle = trigger === 'middle-click' && e.button === 1;

      if (matchAltLeft || matchAltRight || matchMiddle) {
        e.preventDefault();
        e.stopPropagation();
        altConsumedRef.current = true;
        openRingAt(e.clientX, e.clientY, false);
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (sessionRef.current) {
        e.preventDefault();
        closeRing(true);
      } else if (trigger === 'alt-right' && e.altKey) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sessionRef.current) {
        e.preventDefault();
        closeRing(true);
      }
      if (e.key === 'Alt' && sessionRef.current) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altConsumedRef.current) {
        e.preventDefault();
        altConsumedRef.current = false;
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('contextmenu', handleContextMenu, { capture: true });
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
    };
  }, [closeRing, disabled, nativeOverlayMode, openRingAt, trigger]);

  // Native 120Hz pointermove runs DIRECTLY inside WebView2/Browser with ZERO C# IPC!
  useEffect(() => {
    if (!session) return;

    const onMove = (e: PointerEvent) => processPointerMove(e.clientX, e.clientY);
    const onUp = (e: PointerEvent) => {
      if (nativeOverlayMode || sessionRef.current?.clickMode) return;
      const isMatchingRelease =
        (trigger === 'alt-left' && e.button === 0) ||
        (trigger === 'alt-right' && e.button === 2) ||
        (trigger === 'middle-click' && e.button === 1);
      if (!isMatchingRelease) return;
      e.preventDefault();
      processPointerRelease();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      processWheel(e.deltaY);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { capture: true });
    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp, { capture: true });
      window.removeEventListener('wheel', onWheel);
    };
  }, [nativeOverlayMode, processPointerMove, processPointerRelease, processWheel, session, trigger]);

  if (!session) return null;

  const hoveredSlot = hoveredIndex !== null ? activeSlots[hoveredIndex] : null;
  const accentGlow =
    hoveredSlot?.badge.ringGlow || hoveredSlot?.badge.fgColor || currentLayer?.accentColor || '#38BDF8';
  const chassisSize = activeSubring ? 316 : 276;

  return (
    <div
      className="fixed inset-0 z-[9990] select-none"
      style={{
        background: nativeOverlayMode ? 'transparent' : 'rgba(7, 10, 19, 0.56)',
        backdropFilter: nativeOverlayMode ? 'none' : 'blur(6px)',
        WebkitBackdropFilter: nativeOverlayMode ? 'none' : 'blur(6px)',
      }}
    >
      <div
        data-aura-ring-interactive="true"
        className="fixed"
        style={{ left: session.originX, top: session.originY }}
      >
        {/* Machined Chamfered Metal Turntable Plinth */}
        <div
          key={`chassis-${layerAnimKey}`}
          className="metal-plinth anodized-grain ring-snap-in pointer-events-none absolute overflow-hidden rounded-full"
          style={{
            width: chassisSize,
            height: chassisSize,
          }}
        >
          <div
            ref={spotElRef}
            className="pointer-events-none absolute left-1/2 top-1/2 -ml-[88px] -mt-[88px] h-[176px] w-[176px] rounded-full will-change-transform"
            style={{
              background: `radial-gradient(circle, ${accentGlow}36 0%, ${accentGlow}0e 45%, transparent 72%)`,
            }}
          />
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 300">
            <circle cx="150" cy="150" r="139" fill="none" stroke="rgba(96,80,62,0.14)" strokeWidth="0.75" />
            <circle cx="150" cy="150" r="60" fill="none" stroke="rgba(184,107,53,0.28)" strokeWidth="0.85" strokeDasharray="3 5" />
            {Array.from({ length: 24 }, (_, i) => {
              const deg = i * 15;
              const isMajor = i % 3 === 0;
              return (
                <line
                  key={i}
                  x1="150"
                  y1={isMajor ? 6 : 9}
                  x2="150"
                  y2={isMajor ? 14 : 13}
                  stroke={isMajor ? 'rgba(184,107,53,0.58)' : 'rgba(96,80,62,0.22)'}
                  strokeWidth={isMajor ? 1.25 : 0.8}
                  strokeLinecap="round"
                  transform={`rotate(${deg} 150 150)`}
                />
              );
            })}
          </svg>
        </div>

        {/* Center Recessed Milled Well OR Subring Parent Metal Block */}
        <button
          type="button"
          aria-label={activeSubring ? '返回主轮盘' : '取消'}
          onClick={() => {
            if (activeSubring) {
              setActiveSubring(null);
              setHoveredIndex(null);
              setLayerAnimKey((k) => k + 1);
              tactileAudio.playTick(540);
            } else {
              closeRing(true);
            }
          }}
          className="tactile-press absolute left-0 top-0 z-30 cursor-pointer rounded-[14px] focus:outline-none"
          style={{
            transform: `translate3d(-50%, -50%, 0) scale(${hoveredIndex === null ? 1.04 : 0.96})`,
          }}
        >
          {activeSubring ? (
            <BadgeIcon badge={activeSubring.parent.badge} size={56} active />
          ) : (
            <div className="metal-well relative flex h-11 w-11 items-center justify-center rounded-[12px] text-[#7D7468] hover:text-[#25201B] dark:text-[#A89E91] dark:hover:text-[#F4EFE6]">
              <X className="h-4 w-4" strokeWidth={2} />
              {layers.length > 1 && (
                <div className="pointer-events-none absolute -bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1">
                  {layers.map((layer, idx) => (
                    <span
                      key={layer.id}
                      className="h-1 rounded-full transition-all duration-120"
                      style={{
                        width: idx === activeLayerIndex ? 14 : 4,
                        background:
                          idx === activeLayerIndex ? '#B86B35' : 'rgba(125,116,104,0.34)',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </button>

        {/* Zero-stagger instant GPU Satin Metal Blocks */}
        <div key={`orbs-${layerAnimKey}`} className="absolute left-0 top-0">
          {activeSlots.map((slot, idx) => {
            const pos = activePositions[idx];
            if (!pos) return null;
            const isHovered = hoveredIndex === idx;
            const someoneHovered = hoveredIndex !== null;
            const isSubring = slot.kind === 'subring' && Boolean(slot.children?.length);
            const labelPos = getLabelOffset(
              pos.x,
              pos.y,
              activeSubring ? SUBRING_RADIUS : PRIMARY_RADIUS
            );

            const nudge = isHovered ? 3.5 : 0;
            const nx = pos.x + Math.cos(pos.rad) * nudge;
            const ny = pos.y + Math.sin(pos.rad) * nudge;

            return (
              <React.Fragment key={slot.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (isSubring && !activeSubring) {
                      enterSubring(slot, pos.deg);
                    } else {
                      commitSlot(slot);
                    }
                  }}
                  className="absolute left-0 top-0 z-20 -ml-[26px] -mt-[29px] cursor-pointer rounded-[12px] transition-transform duration-120 ease-out focus:outline-none will-change-transform"
                  style={{
                    transform: `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) scale(${
                      isHovered ? 1.10 : someoneHovered ? 0.96 : 1
                    })`,
                    opacity: someoneHovered && !isHovered ? 0.72 : 1,
                  }}
                >
                  <BadgeIcon
                    badge={slot.badge}
                    size={52}
                    indexNum={idx + 1}
                    subCount={slot.children?.length}
                    isSubring={isSubring}
                    angleRad={pos.rad}
                    active={isHovered}
                  />
                </button>

                <div
                  className={`pointer-events-none absolute left-0 top-0 z-20 transition-transform duration-120 ease-out ${
                    labelPos.align === 'center'
                      ? '-translate-x-1/2 -translate-y-1/2'
                      : labelPos.align === 'right'
                      ? '-translate-x-full -translate-y-1/2'
                      : '-translate-y-1/2'
                  }`}
                  style={{
                    left: labelPos.left,
                    top: labelPos.top,
                    transform: `scale(${isHovered ? 1.05 : 1})`,
                    opacity: isHovered ? 1 : someoneHovered ? 0.84 : 0.96,
                  }}
                >
                  <div
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-[9px] px-2.5 py-1 text-[11.5px] tracking-[-0.01em] ${
                      isHovered
                        ? 'hud-chip font-semibold text-[#25201B] ring-1 ring-[#B86B35]/70 dark:text-[#F4EFE6]'
                        : 'bg-[#FFFDF9]/95 font-medium text-[#3D352C] shadow-[0_3px_12px_rgba(45,35,24,0.16)] ring-1 ring-[#685642]/15 dark:bg-[#24201Cf2] dark:text-[#DDD4C6] dark:ring-white/12'
                    }`}
                  >
                    <span className="font-mono-num text-[10px] opacity-50">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{slot.label}</span>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Composed Telemetry Capsule */}
        <div className="pointer-events-none absolute left-0 top-[208px] z-30 -translate-x-1/2">
          <div className="hud-chip flex items-center gap-2 whitespace-nowrap rounded-[10px] px-3.5 py-1.5 text-[11.5px] text-[#7D7468] dark:text-[#A89E91]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: hoveredSlot ? '#B86B35' : '#C89242' }}
            />
            <span className="font-semibold text-[#25201B] dark:text-[#F4EFE6]">
              {hoveredSlot
                ? hoveredSlot.label
                : activeSubring
                ? `${activeSubring.parent.label} · 点选或右键取消`
                : `${currentLayer?.name} · 安全取消区`}
            </span>
            <span className="opacity-35">/</span>
            <span>
              {hoveredSlot
                ? hoveredSlot.kind === 'subring'
                  ? '推过外圈或松手展开子环'
                  : session.clickMode
                  ? '左键点击执行'
                  : '松手执行'
                : '拖出圆环选中 · 右键/Esc 取消'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
