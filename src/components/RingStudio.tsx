import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ACTION_LIBRARY, GLYPH_PALETTES } from '../data/defaultPresets';
import type {
  ActionKind,
  ActionTemplate,
  AppProfile,
  AuraConfig,
  BadgeKind,
  RingLayer,
  RingSlot,
  TriggerMode,
} from '../types/ring';
import { tactileAudio } from '../utils/haptics';
import { BadgeIcon, ICON_MAP, ICON_NAMES } from './BadgeIcon';

interface RingStudioProps {
  config: AuraConfig;
  activeProfile: AppProfile;
  activeLayerIndex: number;
  onSelectProfile: (profileId: string) => void;
  onSelectLayer: (layerIndex: number) => void;
  onUpdateConfig: (updater: (prev: AuraConfig) => AuraConfig) => void;
  onResetDefaults: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onQuickPreview: () => void;
}

const STUDIO_PRIMARY_RADIUS = 108;
const STUDIO_SUBRING_RADIUS = 132;
const SPRING_UI = { type: 'spring' as const, duration: 0.3, bounce: 0.08 };

const ACTION_KIND_LABELS: Record<ActionKind, string> = {
  prompt: '固定提示词',
  ai_pipeline: 'AI 划词',
  launch: '打开应用',
  shortcut: '快捷键',
  system: '系统控制',
  subring: '二级子环',
};

function computeStudioPositions(count: number, isSubring: boolean) {
  const safe = Math.max(count, 1);
  if (isSubring) {
    const sweep = Math.min(240, Math.max(110, (safe - 1) * 32));
    const startDeg = -46;
    const step = safe > 1 ? sweep / (safe - 1) : 0;
    const items = Array.from({ length: safe }, (_, idx) => {
      const deg = startDeg + step * idx;
      const rad = (deg * Math.PI) / 180;
      return {
        x: Math.cos(rad) * STUDIO_SUBRING_RADIUS,
        y: Math.sin(rad) * STUDIO_SUBRING_RADIUS,
        rad,
        deg,
      };
    });
    const prevRad = ((startDeg - 36) * Math.PI) / 180;
    const nextRad = ((startDeg + sweep + 36) * Math.PI) / 180;
    return {
      items,
      addStart: {
        x: Math.cos(prevRad) * STUDIO_SUBRING_RADIUS,
        y: Math.sin(prevRad) * STUDIO_SUBRING_RADIUS,
      },
      addEnd: {
        x: Math.cos(nextRad) * STUDIO_SUBRING_RADIUS,
        y: Math.sin(nextRad) * STUDIO_SUBRING_RADIUS,
      },
    };
  }

  const items = Array.from({ length: safe }, (_, idx) => {
    const deg = -90 + (360 / safe) * idx;
    const rad = (deg * Math.PI) / 180;
    return {
      x: Math.cos(rad) * STUDIO_PRIMARY_RADIUS,
      y: Math.sin(rad) * STUDIO_PRIMARY_RADIUS,
      rad,
      deg,
    };
  });
  return { items, addStart: null, addEnd: null };
}

function getLabelPlacement(x: number, y: number, radius: number) {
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

export const RingStudio: React.FC<RingStudioProps> = ({
  config,
  activeProfile,
  activeLayerIndex,
  onSelectProfile,
  onSelectLayer,
  onUpdateConfig,
  onResetDefaults,
  onExportJson,
  onImportJson,
  onQuickPreview,
}) => {
  const [editingSubringId, setEditingSubringId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'library' | 'inspector'>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    'AI 提示词与思维': true,
    'AI 划词流水线': true,
    '容器与嵌套': true,
    '打开应用与网页': false,
    '窗口与系统调度': false,
    '媒体与音量': false,
    '键盘快捷键': false,
  });

  const currentLayer: RingLayer | undefined =
    activeProfile.layers[activeLayerIndex] || activeProfile.layers[0];

  const editingParentSlot = useMemo(() => {
    if (!editingSubringId || !currentLayer) return null;
    return currentLayer.slots.find((s) => s.id === editingSubringId) || null;
  }, [currentLayer, editingSubringId]);

  const displayedSlots: RingSlot[] = useMemo(() => {
    if (editingParentSlot) return editingParentSlot.children || [];
    return currentLayer?.slots || [];
  }, [currentLayer, editingParentSlot]);

  const selectedSlot: RingSlot | null = useMemo(() => {
    if (!selectedSlotId) return null;
    return displayedSlots.find((s) => s.id === selectedSlotId) || null;
  }, [displayedSlots, selectedSlotId]);

  const layout = useMemo(
    () => computeStudioPositions(displayedSlots.length, Boolean(editingParentSlot)),
    [displayedSlots.length, editingParentSlot]
  );

  // Determine refractive light spot position inside the studio ring
  const focusSpot = useMemo(() => {
    const focusId = hoveredSlotId || selectedSlotId;
    if (!focusId) return { x: 0, y: 0, color: editingParentSlot?.badge.ringGlow || currentLayer?.accentColor || '#38BDF8' };
    const idx = displayedSlots.findIndex((s) => s.id === focusId);
    if (idx === -1 || !layout.items[idx]) {
      return { x: 0, y: 0, color: currentLayer?.accentColor || '#38BDF8' };
    }
    const slot = displayedSlots[idx];
    return {
      x: layout.items[idx].x * 0.65,
      y: layout.items[idx].y * 0.65,
      color: slot.badge.ringGlow || slot.badge.fgColor || '#38BDF8',
    };
  }, [currentLayer?.accentColor, displayedSlots, editingParentSlot?.badge.ringGlow, hoveredSlotId, layout.items, selectedSlotId]);

  const mutateDisplayedSlots = (fn: (slots: RingSlot[]) => RingSlot[]) => {
    if (!currentLayer) return;
    onUpdateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((prof) => {
        if (prof.id !== activeProfile.id) return prof;
        return {
          ...prof,
          layers: prof.layers.map((layer, idx) => {
            if (idx !== activeLayerIndex) return layer;
            if (editingSubringId) {
              return {
                ...layer,
                slots: layer.slots.map((slot) =>
                  slot.id === editingSubringId ? { ...slot, children: fn(slot.children || []) } : slot
                ),
              };
            }
            return { ...layer, slots: fn(layer.slots) };
          }),
        };
      }),
    }));
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<RingSlot>) => {
    mutateDisplayedSlots((slots) =>
      slots.map((s) => {
        if (s.id !== slotId) return s;
        const updated = { ...s, ...patch };
        if (patch.kind === 'subring' && !updated.children) {
          updated.children = [
            {
              id: `child-${Date.now()}`,
              label: '新建子动作',
              shortDesc: '点击配置提示词或指令',
              badge: { kind: 'glyph', value: '新', fgColor: '#67F3E3', bgColor: '#0B0D13' },
              kind: 'prompt',
              payload: '请帮我分析以下内容：\n\n{{selection}}',
            },
          ];
        }
        return updated;
      })
    );
  };

  const handleAddFromTemplate = (tpl?: ActionTemplate, insertAtStart = false) => {
    const newId = `slot-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newSlot: RingSlot = tpl
      ? {
          id: newId,
          label: tpl.label,
          shortDesc: tpl.shortDesc,
          badge: { ...tpl.badge },
          kind: editingParentSlot && tpl.kind === 'subring' ? 'prompt' : tpl.kind,
          payload: tpl.payload,
          aiMode: tpl.aiMode,
          children:
            !editingParentSlot && tpl.children
              ? tpl.children.map((c, idx) => ({ ...c, id: `${newId}-c${idx}` }))
              : undefined,
        }
      : {
          id: newId,
          label: editingParentSlot ? '新思维动作' : '新快捷动作',
          shortDesc: '点击右侧面板自定义功能',
          badge: {
            kind: 'glyph',
            value: editingParentSlot ? '新' : '快',
            fgColor: '#67F3E3',
            bgColor: '#0B0D13',
          },
          kind: 'prompt',
          payload: '在这里输入你的固定提示词，支持 {{selection}} 变量。',
        };

    mutateDisplayedSlots((slots) => {
      if (slots.length >= 12) return slots;
      return insertAtStart ? [newSlot, ...slots] : [...slots, newSlot];
    });
    tactileAudio.playCommit();
    setSelectedSlotId(newId);
    setRightTab('inspector');
  };

  const handleDeleteSlot = (slotId: string) => {
    mutateDisplayedSlots((slots) => slots.filter((s) => s.id !== slotId));
    tactileAudio.playCancel();
    if (selectedSlotId === slotId) {
      setSelectedSlotId(null);
      setRightTab('library');
    }
  };

  const handleMoveSlot = (slotId: string, dir: -1 | 1) => {
    mutateDisplayedSlots((slots) => {
      const idx = slots.findIndex((s) => s.id === slotId);
      if (idx === -1) return slots;
      const target = (idx + dir + slots.length) % slots.length;
      const copy = [...slots];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    tactileAudio.playTick(720);
  };

  const handleAddLayer = () => {
    const newLayer: RingLayer = {
      id: `layer-${Date.now()}`,
      name: `自定义盘 ${activeProfile.layers.length + 1}`,
      accentColor: '#10B981',
      slots: [
        {
          id: `s-${Date.now()}-1`,
          label: '灵感速记',
          shortDesc: '快速粘贴结构化笔记模板',
          badge: { kind: 'glyph', value: '记', fgColor: '#34D399', bgColor: '#0B0D13' },
          kind: 'prompt',
          payload: '【灵感记录】{{date}}\n核心想法：{{selection}}',
        },
        {
          id: `s-${Date.now()}-2`,
          label: '一键总结',
          shortDesc: '提炼 3 条核心要点',
          badge: { kind: 'glyph', value: '摘', fgColor: '#38BDF8', bgColor: '#0B0D13' },
          kind: 'ai_pipeline',
          aiMode: 'overlay',
          payload: '请提炼 3 条核心要点：\n\n{{selection}}',
        },
      ],
    };
    onUpdateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id ? { ...p, layers: [...p.layers, newLayer] } : p
      ),
    }));
    onSelectLayer(activeProfile.layers.length);
    setEditingSubringId(null);
    setSelectedSlotId(null);
    tactileAudio.playCommit();
  };

  const handleAddProfile = () => {
    const name = window.prompt('输入要专属适配的软件名称（例如：Cursor、Notion、剪映）：');
    if (!name?.trim()) return;
    const trimmed = name.trim();
    const newProfId = `prof-${Date.now()}`;
    const newProf: AppProfile = {
      id: newProfId,
      name: trimmed,
      shortTag: trimmed.slice(0, 2).toUpperCase(),
      icon: 'Sparkles',
      accentColor: '#0EA5E9',
      layers: [
        {
          id: `layer-${Date.now()}`,
          name: `${trimmed} 专属盘`,
          accentColor: '#0EA5E9',
          slots: [
            {
              id: `p-s1-${Date.now()}`,
              label: '高频快捷键',
              shortDesc: `专为 ${trimmed} 定制`,
              badge: { kind: 'icon', value: 'Keyboard', fgColor: '#67F3E3', bgColor: '#0B0D13' },
              kind: 'shortcut',
              payload: 'Ctrl+K',
            },
            {
              id: `p-s2-${Date.now()}`,
              label: 'AI 助手',
              shortDesc: '划词直接处理当前内容',
              badge: { kind: 'icon', value: 'Sparkles', fgColor: '#C084FC', bgColor: '#0B0D13' },
              kind: 'ai_pipeline',
              aiMode: 'overlay',
              payload: '请协助处理以下内容：\n\n{{selection}}',
            },
          ],
        },
      ],
    };
    onUpdateConfig((prev) => ({
      ...prev,
      activeProfileId: newProfId,
      profiles: [...prev.profiles, newProf],
    }));
    onSelectProfile(newProfId);
    setEditingSubringId(null);
    setSelectedSlotId(null);
  };

  const groupedLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<string, ActionTemplate[]>();
    ACTION_LIBRARY.forEach((item) => {
      if (
        q &&
        !item.label.toLowerCase().includes(q) &&
        !item.shortDesc.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return;
      }
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    });
    return Array.from(map.entries());
  }, [searchQuery]);

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* LEFT + CENTER AIRY GALLERY STAGE */}
      <div className="relative flex flex-1 flex-col items-center justify-between overflow-hidden px-6 pb-5 pt-2">
        {/* Top Floating App Profile & Layer Dock */}
        <div className="z-20 flex flex-col items-center gap-2.5">
          {/* App Profiles Precision Capsule */}
          <div className="hud-chip flex items-center gap-1 rounded-[12px] p-1">
            {config.profiles.map((prof) => {
              const active = prof.id === activeProfile.id;
              const ProfIcon = ICON_MAP[prof.icon] || Sparkles;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => {
                    onSelectProfile(prof.id);
                    setEditingSubringId(null);
                    setSelectedSlotId(null);
                    tactileAudio.playTick(680);
                  }}
                  title={prof.name}
                  className={`tactile-press relative flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="studio-profile-pill"
                      transition={SPRING_UI}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(15,23,42,0.08),0_0_0_0.5px_rgba(0,0,0,0.04)] dark:bg-white/14 dark:shadow-none"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {prof.id === 'global' ? (
                      <ProfIcon className="h-3.5 w-3.5" strokeWidth={1.85} />
                    ) : (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: prof.accentColor }}
                      />
                    )}
                    <span>{prof.name}</span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddProfile}
              title="添加应用专属配置"
              className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-black/5 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          {/* Second Row: Sub-Ring Breadcrumb OR Whisper-quiet Scroll Layer Tabs */}
          {editingParentSlot ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingSubringId(null);
                  setSelectedSlotId(null);
                  tactileAudio.playTick(540);
                }}
                className="hud-chip tactile-press flex cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-[#eef2fa] dark:hover:text-[#7fe3ff]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
                <span>返回主环</span>
              </button>
              <span className="text-xs text-slate-400">
                {currentLayer?.name} › <strong className="font-medium text-slate-700 dark:text-slate-200">{editingParentSlot.label}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {activeProfile.layers.map((layer, idx) => {
                const active = idx === activeLayerIndex;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => {
                      onSelectLayer(idx);
                      setEditingSubringId(null);
                      setSelectedSlotId(null);
                      tactileAudio.playTick(700);
                    }}
                    className={`tactile-press flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                      active
                        ? 'bg-slate-900/8 text-slate-900 dark:bg-white/14 dark:text-white'
                        : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full transition-opacity"
                      style={{
                        background: layer.accentColor,
                        opacity: active ? 1 : 0.45,
                      }}
                    />
                    {layer.name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleAddLayer}
                title="新增滚轮切换层"
                className="tactile-press flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <Plus className="h-3 w-3" strokeWidth={2} />
              </button>
            </div>
          )}
        </div>

        {/* CENTER LIQUID GLASS RING STAGE */}
        <div className="relative flex flex-1 items-center justify-center">
          <div className="relative flex h-[430px] w-[540px] items-center justify-center">
            {/* Machined Chamfered Metal Turntable Plinth */}
            <motion.div
              animate={{
                width: editingParentSlot ? 350 : 306,
                height: editingParentSlot ? 350 : 306,
              }}
              transition={SPRING_UI}
              className="metal-plinth anodized-grain pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
            >
              <motion.div
                animate={{ x: focusSpot.x, y: focusSpot.y }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute left-1/2 top-1/2 -ml-[95px] -mt-[95px] h-[190px] w-[190px] rounded-full will-change-transform"
                style={{
                  background: `radial-gradient(circle, ${focusSpot.color}32 0%, ${focusSpot.color}0a 45%, transparent 72%)`,
                }}
              />
              {/* Precision Laser-Etched 24-Tick Radial Bezel Dial */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 300">
                <circle cx="150" cy="150" r="139" fill="none" stroke="rgba(96,80,62,0.14)" strokeWidth="0.75" />
                <circle cx="150" cy="150" r="56" fill="none" stroke="rgba(184,107,53,0.28)" strokeWidth="0.85" strokeDasharray="3 5" />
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
            </motion.div>

            {/* Center Milled Well: X or Parent Metal Block (e.g. 思) */}
            <div className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
              {editingParentSlot ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setEditingSubringId(null);
                    setSelectedSlotId(null);
                    tactileAudio.playTick(540);
                  }}
                  title="点击返回主环"
                  className="cursor-pointer rounded-[14px] focus:outline-none"
                >
                  <BadgeIcon badge={editingParentSlot.badge} size={62} active />
                </motion.button>
              ) : (
                <div className="metal-well flex h-11 w-11 items-center justify-center rounded-[12px] text-slate-400">
                  <X className="h-4 w-4" strokeWidth={1.85} />
                </div>
              )}
            </div>

            {/* Interactive Ring Orbs */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={editingParentSlot ? `studio-sub-${editingParentSlot.id}` : `studio-layer-${currentLayer?.id}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="absolute left-1/2 top-1/2"
              >
                {displayedSlots.map((slot, idx) => {
                  const pos = layout.items[idx];
                  if (!pos) return null;
                  const isSelected = selectedSlotId === slot.id;
                  const isHovered = hoveredSlotId === slot.id;
                  const isSubring = slot.kind === 'subring';
                  const labelPos = getLabelPlacement(
                    pos.x,
                    pos.y,
                    editingParentSlot ? STUDIO_SUBRING_RADIUS : STUDIO_PRIMARY_RADIUS
                  );

                  return (
                    <React.Fragment key={slot.id}>
                      <motion.button
                        type="button"
                        onMouseEnter={() => setHoveredSlotId(slot.id)}
                        onMouseLeave={() => setHoveredSlotId((prev) => (prev === slot.id ? null : prev))}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setRightTab('inspector');
                          tactileAudio.playTick(680);
                        }}
                        onDoubleClick={() => {
                          if (isSubring && !editingParentSlot) {
                            setEditingSubringId(slot.id);
                            setSelectedSlotId(null);
                            tactileAudio.playSubring();
                          }
                        }}
                        animate={{
                          x: pos.x,
                          y: pos.y,
                          scale: isSelected ? 1.12 : isHovered ? 1.07 : 1,
                        }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_UI}
                        className="absolute left-0 top-0 z-20 -ml-[26px] -mt-[29px] cursor-pointer rounded-[12px] focus:outline-none"
                      >
                        <BadgeIcon
                          badge={slot.badge}
                          size={52}
                          indexNum={idx + 1}
                          subCount={slot.children?.length}
                          isSubring={isSubring}
                          angleRad={pos.rad}
                          active={isSelected || isHovered}
                        />
                      </motion.button>

                      {/* Precision Sael-style Metal Block Label Tag */}
                      <motion.div
                        animate={{
                          x: labelPos.left,
                          y: labelPos.top,
                          scale: isSelected ? 1.03 : 1,
                        }}
                        transition={SPRING_UI}
                        className={`hud-chip absolute left-0 top-0 z-20 flex -translate-y-1/2 items-center gap-0.5 rounded-[10px] p-0.5 ${
                          labelPos.align === 'center'
                            ? '-translate-x-1/2'
                            : labelPos.align === 'right'
                            ? '-translate-x-full'
                            : ''
                        } ${
                          isSelected
                            ? 'ring-1 ring-[#B86B35]/75'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredSlotId(slot.id)}
                          onMouseLeave={() => setHoveredSlotId((prev) => (prev === slot.id ? null : prev))}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setRightTab('inspector');
                            tactileAudio.playTick(680);
                          }}
                          className={`tactile-press cursor-pointer whitespace-nowrap rounded-full py-1 text-[12px] font-medium tracking-[-0.01em] ${
                            isSubring && !editingParentSlot ? 'pl-2.5 pr-1' : 'px-2.5'
                          } ${
                            isSelected
                              ? 'text-slate-950 dark:text-white'
                              : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
                          }`}
                        >
                          {slot.label}
                        </button>
                        {isSubring && !editingParentSlot && (
                          <button
                            type="button"
                            title={`进入「${slot.label}」子环`}
                            onClick={() => {
                              setEditingSubringId(slot.id);
                              setSelectedSlotId(null);
                              tactileAudio.playSubring();
                            }}
                            className="tactile-press inline-flex cursor-pointer items-center rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500 transition-colors hover:bg-slate-900 hover:text-white dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white dark:hover:text-slate-950"
                          >
                            {slot.children?.length || 0}
                            <ChevronRight className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </motion.div>
                    </React.Fragment>
                  );
                })}

                {/* Sub-ring Arc Endpoints: Whisper-soft Glass "+" Orbs */}
                {editingParentSlot && layout.addStart && layout.addEnd && displayedSlots.length < 12 && (
                  <>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.07 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleAddFromTemplate(undefined, true)}
                      style={{ x: layout.addStart.x, y: layout.addStart.y }}
                      className="hud-chip group absolute left-0 top-0 z-10 -ml-[22px] -mt-[22px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-[11px] text-slate-400 transition-colors hover:text-slate-900 dark:hover:text-[#7fe3ff]"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.8} />
                      <span className="pointer-events-none absolute left-13 whitespace-nowrap text-[11.5px] font-medium text-slate-400 transition-colors group-hover:text-slate-700 dark:group-hover:text-slate-200">
                        添加动作
                      </span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.07 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleAddFromTemplate(undefined, false)}
                      style={{ x: layout.addEnd.x, y: layout.addEnd.y }}
                      className="hud-chip group absolute left-0 top-0 z-10 -ml-[22px] -mt-[22px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-[11px] text-slate-400 transition-colors hover:text-slate-900 dark:hover:text-[#7fe3ff]"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.8} />
                      <span className="pointer-events-none absolute right-13 whitespace-nowrap text-[11.5px] font-medium text-slate-400 transition-colors group-hover:text-slate-700 dark:group-hover:text-slate-200">
                        添加动作
                      </span>
                    </motion.button>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Floating Control Dock */}
        <div className="hud-chip z-20 flex flex-wrap items-center gap-1.5 rounded-[14px] p-1.5">
          {/* Trigger Mode Segmented Pills */}
          <div className="flex items-center rounded-full bg-black/[0.04] p-0.5 dark:bg-white/[0.06]">
            {(
              [
                { id: 'alt-left', label: 'Alt + 左键' },
                { id: 'alt-right', label: 'Alt + 右键' },
                { id: 'middle-click', label: '中键' },
              ] as { id: TriggerMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onUpdateConfig((prev) => ({ ...prev, trigger: opt.id }));
                  tactileAudio.playTick(700);
                }}
                className={`tactile-press cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  config.trigger === opt.id
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-white/16 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="mx-0.5 h-4 w-[0.5px] bg-black/10 dark:bg-white/12" />

          {displayedSlots.length < 12 && (
            <button
              type="button"
              onClick={() => handleAddFromTemplate(undefined, false)}
              className="tactile-press flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-medium text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
              槽位
              <span className="tabular-nums text-slate-400">{displayedSlots.length}/12</span>
            </button>
          )}

          <button
            type="button"
            onClick={onQuickPreview}
            className="tactile-press flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-[11.5px] font-medium text-white shadow-sm hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
          >
            <Play className="h-3 w-3 fill-current" />
            原地试甩
          </button>

          <span className="mx-0.5 h-4 w-[0.5px] bg-black/10 dark:bg-white/12" />

          <button
            type="button"
            onClick={onExportJson}
            title="导出 .ring.json 配置包"
            className="tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.85} />
          </button>

          <label
            title="导入 .ring.json 配置包"
            className="tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.85} />
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={onResetDefaults}
            title="恢复默认配置"
            className="tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-black/5 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.85} />
          </button>
        </div>
      </div>

      {/* RIGHT DETACHED FLOATING PRECISION HUD INSPECTOR */}
      <aside className="hud-panel m-3 ml-0 mt-1 flex w-[340px] shrink-0 flex-col overflow-hidden rounded-[18px]">
        {/* Segmented Control */}
        <div className="hairline-b p-3">
          <div className="relative flex rounded-2xl bg-black/[0.045] p-1 dark:bg-white/[0.06]">
            {(
              [
                { id: 'library', label: '动作库' },
                { id: 'inspector', label: selectedSlot ? `编辑 · ${selectedSlot.label}` : '节点编辑' },
              ] as const
            ).map((tab) => {
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`relative flex-1 cursor-pointer truncate rounded-xl py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="inspector-tab-thumb"
                      transition={SPRING_UI}
                      className="absolute inset-0 rounded-xl bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)] dark:bg-white/14 dark:shadow-none"
                    />
                  )}
                  <span className="relative z-10 px-2">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: ACTION LIBRARY */}
        {rightTab === 'library' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="p-3 pb-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索动作或思维提示词"
                  className="w-full rounded-2xl bg-black/[0.04] py-2 pl-9 pr-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white/90 focus:ring-1 focus:ring-black/10 dark:bg-white/[0.06] dark:text-slate-100 dark:focus:bg-white/10"
                />
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4 pt-1">
              {groupedLibrary.map(([category, items]) => {
                const isOpen = searchQuery.trim().length > 0 || openCategories[category];
                return (
                  <div
                    key={category}
                    className="overflow-hidden rounded-2xl bg-white/55 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCategories((prev) => ({ ...prev, [category]: !prev[category] }))
                      }
                      className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-[12px] font-medium text-slate-700 transition-colors hover:bg-white/60 dark:text-slate-200 dark:hover:bg-white/[0.04]"
                    >
                      <span>{category}</span>
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.8} />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.8} />
                      )}
                    </button>

                    {isOpen && (
                      <div className="hairline-t space-y-1 p-1.5">
                        {items.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleAddFromTemplate(tpl)}
                            className="tactile-press group flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-white/85 dark:hover:bg-white/[0.07]"
                          >
                            <BadgeIcon badge={tpl.badge} size={34} isSubring={tpl.kind === 'subring'} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                                {tpl.label}
                              </div>
                              <div className="truncate text-[11px] text-slate-400">
                                {tpl.shortDesc}
                              </div>
                            </div>
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/[0.04] text-slate-400 transition-colors group-hover:bg-slate-900 group-hover:text-white dark:bg-white/8 dark:group-hover:bg-white dark:group-hover:text-slate-950">
                              <Plus className="h-3 w-3" strokeWidth={2} />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: NODE INSPECTOR */}
        {rightTab === 'inspector' && (
          <div className="flex-1 overflow-y-auto px-3.5 pb-8 pt-3.5">
            {!selectedSlot ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.04] text-slate-400 dark:bg-white/[0.06]">
                  <SlidersHorizontal className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  点选左侧任意气泡
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">
                  自由定制单字印章、配色、提示词变量，或将其展开为二级子轮盘
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Selected Orb Summary Header */}
                <div className="flex items-center justify-between rounded-2xl bg-white/60 p-3 shadow-[0_1px_4px_rgba(15,23,42,0.04)] dark:bg-white/[0.05]">
                  <div className="flex items-center gap-3">
                    <BadgeIcon
                      badge={selectedSlot.badge}
                      size={46}
                      isSubring={selectedSlot.kind === 'subring'}
                      active
                    />
                    <div>
                      <div className="text-[13.5px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                        {selectedSlot.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {ACTION_KIND_LABELS[selectedSlot.kind]}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveSlot(selectedSlot.id, -1)}
                      title="逆时针调序"
                      className="tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/[0.04] text-xs text-slate-600 hover:bg-black/[0.08] dark:bg-white/8 dark:text-slate-300"
                    >
                      ↺
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlot(selectedSlot.id, 1)}
                      title="顺时针调序"
                      className="tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/[0.04] text-xs text-slate-600 hover:bg-black/[0.08] dark:bg-white/8 dark:text-slate-300"
                    >
                      ↻
                    </button>
                  </div>
                </div>

                {/* Title & Desc */}
                <div className="space-y-2 rounded-2xl bg-white/55 p-3 dark:bg-white/[0.04]">
                  <input
                    type="text"
                    value={selectedSlot.label}
                    onChange={(e) => handleUpdateSlot(selectedSlot.id, { label: e.target.value })}
                    placeholder="动作名称"
                    className="w-full rounded-xl bg-black/[0.035] px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:bg-white focus:ring-1 focus:ring-black/10 dark:bg-white/[0.06] dark:text-white"
                  />
                  <input
                    type="text"
                    value={selectedSlot.shortDesc || ''}
                    onChange={(e) => handleUpdateSlot(selectedSlot.id, { shortDesc: e.target.value })}
                    placeholder="悬浮微提示"
                    className="w-full rounded-xl bg-black/[0.035] px-3 py-2 text-xs text-slate-600 outline-none focus:bg-white focus:ring-1 focus:ring-black/10 dark:bg-white/[0.06] dark:text-slate-300"
                  />
                </div>

                {/* Badge Designer */}
                <div className="space-y-2.5 rounded-2xl bg-white/55 p-3 dark:bg-white/[0.04]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">徽章形态</span>
                    <div className="inline-flex rounded-full bg-black/[0.05] p-0.5 text-[11px] dark:bg-white/8">
                      {(
                        [
                          { id: 'glyph', label: '单字' },
                          { id: 'emoji', label: 'Emoji' },
                          { id: 'icon', label: '图标' },
                        ] as { id: BadgeKind; label: string }[]
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() =>
                            handleUpdateSlot(selectedSlot.id, {
                              badge: {
                                ...selectedSlot.badge,
                                kind: b.id,
                                value:
                                  b.id === 'glyph'
                                    ? selectedSlot.label.slice(0, 1) || '思'
                                    : b.id === 'emoji'
                                    ? '✨'
                                    : 'Sparkles',
                              },
                            })
                          }
                          className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                            selectedSlot.badge.kind === b.id
                              ? 'bg-white text-slate-950 shadow-2xs dark:bg-white/16 dark:text-white'
                              : 'text-slate-500'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedSlot.badge.kind !== 'icon' ? (
                    <input
                      type="text"
                      maxLength={2}
                      value={selectedSlot.badge.value}
                      onChange={(e) =>
                        handleUpdateSlot(selectedSlot.id, {
                          badge: { ...selectedSlot.badge, value: e.target.value },
                        })
                      }
                      className="w-full rounded-xl bg-black/[0.035] px-3 py-1.5 text-center text-base font-semibold text-slate-900 outline-none focus:bg-white dark:bg-white/[0.06] dark:text-white"
                    />
                  ) : (
                    <div className="grid max-h-24 grid-cols-6 gap-1 overflow-y-auto">
                      {ICON_NAMES.map((iconName) => {
                        const Ico = ICON_MAP[iconName];
                        const active = selectedSlot.badge.value === iconName;
                        return (
                          <button
                            key={iconName}
                            type="button"
                            onClick={() =>
                              handleUpdateSlot(selectedSlot.id, {
                                badge: { ...selectedSlot.badge, value: iconName },
                              })
                            }
                            className={`tactile-press flex h-8 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                              active
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                                : 'text-slate-500 hover:bg-black/[0.05] dark:text-slate-300 dark:hover:bg-white/10'
                            }`}
                          >
                            <Ico className="h-3.5 w-3.5" strokeWidth={1.85} />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Curated Apple Ceramic Color Swatches */}
                  <div className="flex items-center justify-between pt-0.5">
                    {GLYPH_PALETTES.map((pal) => (
                      <button
                        key={pal.name}
                        type="button"
                        title={pal.name}
                        onClick={() =>
                          handleUpdateSlot(selectedSlot.id, {
                            badge: {
                              ...selectedSlot.badge,
                              fgColor: pal.fg,
                              bgColor: pal.bg,
                              ringGlow: pal.glow,
                            },
                          })
                        }
                        className="tactile-press flex h-6 w-6 cursor-pointer items-center justify-center rounded-full shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)] hover:scale-110"
                        style={{ background: pal.bg }}
                      >
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: pal.fg }} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action Kind Pill Grid (replaces ugly native <select>) */}
                <div className="space-y-2 rounded-2xl bg-white/55 p-3 dark:bg-white/[0.04]">
                  <span className="block text-[11px] font-medium text-slate-500">触发类型</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(Object.keys(ACTION_KIND_LABELS) as ActionKind[])
                      .filter((k) => !(editingParentSlot && k === 'subring'))
                      .map((k) => {
                        const active = selectedSlot.kind === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => handleUpdateSlot(selectedSlot.id, { kind: k })}
                            className={`tactile-press cursor-pointer rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950'
                                : 'bg-black/[0.035] text-slate-600 hover:bg-black/[0.07] dark:bg-white/[0.05] dark:text-slate-300'
                            }`}
                          >
                            {ACTION_KIND_LABELS[k]}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Subring Action OR Prompt/Payload Editor */}
                {selectedSlot.kind === 'subring' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubringId(selectedSlot.id);
                      setSelectedSlotId(null);
                      tactileAudio.playSubring();
                    }}
                    className="tactile-press flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-slate-800 dark:bg-white dark:text-slate-950"
                  >
                    进入编辑子轮盘（{selectedSlot.children?.length || 0}）
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <div className="space-y-2 rounded-2xl bg-white/55 p-3 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">
                        {selectedSlot.kind === 'prompt' || selectedSlot.kind === 'ai_pipeline'
                          ? '提示词内容'
                          : '指令 / 路径'}
                      </span>
                      {(selectedSlot.kind === 'prompt' || selectedSlot.kind === 'ai_pipeline') && (
                        <div className="flex gap-1">
                          {['{{selection}}', '{{clipboard}}'].map((token) => (
                            <button
                              key={token}
                              type="button"
                              onClick={() =>
                                handleUpdateSlot(selectedSlot.id, {
                                  payload: `${selectedSlot.payload}${selectedSlot.payload ? ' ' : ''}${token}`,
                                })
                              }
                              className="tactile-press cursor-pointer rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-black/[0.1] dark:bg-white/10 dark:text-slate-300"
                            >
                              +{token}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={selectedSlot.payload}
                      onChange={(e) => handleUpdateSlot(selectedSlot.id, { payload: e.target.value })}
                      className="w-full resize-none rounded-xl bg-black/[0.035] p-2.5 text-xs leading-relaxed text-slate-800 outline-none focus:bg-white dark:bg-white/[0.06] dark:text-slate-100"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteSlot(selectedSlot.id)}
                  className="tactile-press flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-medium text-rose-500/90 transition-colors hover:bg-rose-500/8"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                  移除此槽位
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
