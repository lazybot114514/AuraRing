import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { LivePlayground } from './components/LivePlayground';
import { RadialRingOverlay } from './components/RadialRingOverlay';
import { RingStudio } from './components/RingStudio';
import { DEFAULT_CONFIG } from './data/defaultPresets';
import type { AuraConfig, ExecutionEvent, RingSlot } from './types/ring';
import { tactileAudio } from './utils/haptics';
import {
  executeNativeAction,
  isNativeHost,
  isOverlayWindow,
  syncConfigToNative,
} from './utils/nativeBridge';

const STORAGE_KEY = 'auraring_config_v3';
const SPRING_CHROME = { type: 'spring' as const, duration: 0.22, bounce: 0 };

function loadConfig(): AuraConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuraConfig;
      if (parsed?.version === '1.0' && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_CONFIG;
}

function synthesizeDemoResult(slot: RingSlot, selectedText: string): string {
  const snippet = selectedText || '（未划选文本，已针对当前提案草稿执行）';
  if (slot.id === 'think-counter') {
    return `【最强反驳视角 · 模拟直出】\n1. 习惯迁移阻力：高频用户已有肌肉记忆，若呼出延迟超过 20ms 或与系统热键冲突，留存会断崖下跌。\n2. 生态冷启动：用户不愿从零配置 64 个槽位，必须内置高价值开箱即用配置包（如“思考盘”“AI 盘”）。\n3. 隐私边界：若直连云端 AI，需支持自带 API Key 与本地 Ollama，消除数据外泄顾虑。\n\n源片段：${snippet.slice(0, 60)}${snippet.length > 60 ? '...' : ''}`;
  }
  if (slot.id === 'think-oneline') {
    return `【一句话表达】用不到 4 MB 的苹果级液态玻璃轮盘，在任意软件里一甩直出深度思考与 AI 流水线。`;
  }
  if (slot.kind === 'ai_pipeline' || slot.kind === 'prompt') {
    return slot.payload
      .replace(/\{\{selection\}\}/g, selectedText || '（当前焦点内容）')
      .replace(/\{\{clipboard\}\}/g, '（已读取系统剪贴板）')
      .replace(/\{\{date\}\}/g, new Date().toLocaleDateString('zh-CN'));
  }
  if (slot.kind === 'shortcut') {
    return `已发送快捷键：${slot.payload}`;
  }
  if (slot.kind === 'launch') {
    return `已唤醒目标：${slot.payload}`;
  }
  return `已执行系统控制：${slot.label}`;
}

export default function App() {
  const overlayOnly = useMemo(() => isOverlayWindow(), []);
  const nativeHost = useMemo(() => isNativeHost(), []);

  const [config, setConfig] = useState<AuraConfig>(loadConfig);
  const [activeTab, setActiveTab] = useState<'studio' | 'playground'>('studio');
  const [activeLayerIndex, setActiveLayerIndex] = useState(0);
  const [externalOpenPoint, setExternalOpenPoint] = useState<{
    x: number;
    y: number;
    nonce: number;
  } | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [history, setHistory] = useState<ExecutionEvent[]>([]);
  const [latestOverlayCard, setLatestOverlayCard] = useState<ExecutionEvent | null>(null);
  const [toast, setToast] = useState<{ id: number; title: string; subtitle: string } | null>(null);

  useEffect(() => {
    if (overlayOnly) {
      document.documentElement.classList.add('overlay-mode');
    }
  }, [overlayOnly]);

  useEffect(() => {
    tactileAudio.enabled = config.soundEnabled;
  }, [config.soundEnabled]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', config.theme === 'dark');
  }, [config.theme]);

  // Listen for config push from Native C# Host (keeps Overlay & Studio 100% synced)
  useEffect(() => {
    const webview = window.chrome?.webview;
    if (!webview) return;

    const handler = (ev: { data: unknown }) => {
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg && msg.type === 'load_config' && msg.config?.version === '1.0') {
          setConfig(msg.config);
        } else if (msg && msg.type === 'switch_profile' && typeof msg.profileId === 'string') {
          setConfig((prev) => {
            if (prev.activeProfileId === msg.profileId) return prev;
            if (prev.profiles.some((p) => p.id === msg.profileId)) {
              return { ...prev, activeProfileId: msg.profileId };
            }
            return prev;
          });
        }
      } catch {
        // ignore malformed host message
      }
    };

    webview.addEventListener('message', handler);
    return () => webview.removeEventListener('message', handler);
  }, []);

  // Persist config locally and sync to Native C# Host when in Studio window
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore quota errors
    }
    if (nativeHost && !overlayOnly) {
      syncConfigToNative(config);
    }
  }, [config, nativeHost, overlayOnly]);

  const activeProfile = useMemo(
    () => config.profiles.find((p) => p.id === config.activeProfileId) || config.profiles[0],
    [config.activeProfileId, config.profiles]
  );

  useEffect(() => {
    if (activeLayerIndex >= activeProfile.layers.length) {
      setActiveLayerIndex(0);
    }
  }, [activeLayerIndex, activeProfile.layers.length]);

  const showToast = useCallback((title: string, subtitle: string) => {
    const id = Date.now();
    setToast({ id, title, subtitle });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2600);
  }, []);

  const handleExecute = useCallback(
    (slot: RingSlot, meta: { parentLabel?: string; layerName: string; selectedText: string }) => {
      // In Native Windows Host, execute real OS-level action (paste, shortcut, launch, window pin, mute)
      if (nativeHost) {
        executeNativeAction(slot, meta.parentLabel, meta.layerName);
        if (overlayOnly) return;
      }

      const rendered = synthesizeDemoResult(slot, meta.selectedText);
      const event: ExecutionEvent = {
        id: `ev-${Date.now()}`,
        timestamp: Date.now(),
        slot,
        parentLabel: meta.parentLabel,
        layerName: meta.layerName,
        selectedText: meta.selectedText,
        resultText: rendered,
      };
      setHistory((prev) => [event, ...prev].slice(0, 20));

      if (slot.kind === 'prompt' || (slot.kind === 'ai_pipeline' && slot.aiMode === 'insert')) {
        const promptText = slot.payload
          .replace(/\{\{selection\}\}/g, meta.selectedText || '')
          .replace(/\{\{clipboard\}\}/g, '')
          .trim();
        setChatDraft(promptText);
        navigator.clipboard?.writeText(promptText).catch(() => {});
      }
      if (slot.kind === 'ai_pipeline') {
        setLatestOverlayCard(event);
      }

      const pathLabel = meta.parentLabel ? `${meta.parentLabel} › ${slot.label}` : slot.label;
      showToast(
        pathLabel,
        slot.kind === 'prompt' || slot.kind === 'ai_pipeline'
          ? '已填入对话区并复制到剪贴板'
          : rendered
      );
    },
    [nativeHost, overlayOnly, showToast]
  );

  // Dedicated transparent full-screen Overlay mode for AuraRing.exe global hook
  if (overlayOnly) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-transparent">
        <RadialRingOverlay
          layers={activeProfile.layers}
          activeLayerIndex={activeLayerIndex}
          onLayerChange={setActiveLayerIndex}
          trigger={config.trigger}
          onExecute={handleExecute}
          nativeOverlayMode
        />
      </div>
    );
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'auraring-preset.ring.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出配置包', 'auraring-preset.ring.json');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AuraConfig;
        if (parsed?.version === '1.0' && Array.isArray(parsed.profiles)) {
          setConfig(parsed);
          setActiveLayerIndex(0);
          showToast('导入成功', `已加载 ${parsed.profiles.length} 套专属轮盘`);
        } else {
          showToast('导入失败', '文件格式不符合 AuraRing v1.0 规范');
        }
      } catch {
        showToast('导入失败', '无法解析 JSON 文件');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="metal-stage relative flex h-screen w-screen flex-col overflow-hidden text-[#25201B] transition-colors duration-200 dark:text-[#F4EFE6]">
      {/* Minimalist Warm Ceramic Top Chrome */}
      <header className="relative z-20 flex h-15 shrink-0 items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#FFFDF9] shadow-[0_3px_10px_rgba(68,56,42,0.14),inset_0_1px_0_#ffffff] ring-1 ring-[#6E5C49]/20 dark:bg-[#2A2520] dark:ring-[#F4EFE6]/15">
            <span className="font-mono-num text-[11px] font-bold text-[#B86B35] dark:text-[#E5BA73]">AR</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#25201B] dark:text-[#F4EFE6]">
              AuraRing
            </span>
            <span className="font-mono-num hidden text-[10px] font-medium uppercase tracking-wider text-[#8C7F70] sm:inline">
              WARM CERAMIC
            </span>
          </div>
        </div>

        <div className="hud-chip flex items-center gap-0.5 rounded-[12px] p-1">
          {(
            [
              { id: 'studio', label: '配置工作台' },
              { id: 'playground', label: '实时体验' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  tactileAudio.playTick(680);
                }}
                className={`tactile-press relative cursor-pointer rounded-[9px] px-4 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'text-[#25201B] dark:text-[#1A1714]'
                    : 'text-[#7D7468] hover:text-[#25201B] dark:text-[#A89E91] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="top-seg-thumb"
                    transition={SPRING_CHROME}
                    className="absolute inset-0 rounded-[9px] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(68,56,42,0.10)] dark:bg-[#F4EFE6]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-num hidden text-[11px] font-medium text-[#8C7F70] md:inline">
            {config.trigger === 'alt-left'
              ? 'ALT + LEFT CLICK'
              : config.trigger === 'alt-right'
              ? 'ALT + RIGHT CLICK'
              : 'MIDDLE CLICK'}
          </span>

          <button
            type="button"
            onClick={() => setConfig((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
            title={config.soundEnabled ? '关闭轻触音效' : '开启轻触音效'}
            className="hud-chip tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] text-[#6A5F52] hover:text-[#25201B] dark:text-[#C8BEB0] dark:hover:text-[#E5BA73]"
          >
            {config.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.85} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.85} />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setConfig((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }))
            }
            title="切换暖白米色 / 深咖胡桃木主题"
            className="hud-chip tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] text-[#6A5F52] hover:text-[#B86B35] dark:text-[#C8BEB0] dark:hover:text-[#E5BA73]"
          >
            {config.theme === 'light' ? (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.85} />
            ) : (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.85} />
            )}
          </button>
        </div>
      </header>

      <main className="relative z-10 min-h-0 flex-1 overflow-hidden">
        {activeTab === 'studio' ? (
          <RingStudio
            config={config}
            activeProfile={activeProfile}
            activeLayerIndex={activeLayerIndex}
            onSelectProfile={(profileId) => {
              setConfig((prev) => ({ ...prev, activeProfileId: profileId }));
              setActiveLayerIndex(0);
            }}
            onSelectLayer={setActiveLayerIndex}
            onUpdateConfig={setConfig}
            onResetDefaults={() => {
              setConfig(DEFAULT_CONFIG);
              setActiveLayerIndex(0);
              showToast('已恢复默认轮盘', '主环、思考动作子环与 3 层场景盘');
            }}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onQuickPreview={() =>
              setExternalOpenPoint({
                x: window.innerWidth * 0.41,
                y: window.innerHeight * 0.52,
                nonce: Date.now(),
              })
            }
          />
        ) : (
          <LivePlayground
            layers={activeProfile.layers}
            activeLayerIndex={activeLayerIndex}
            trigger={config.trigger}
            chatDraft={chatDraft}
            onChangeChatDraft={setChatDraft}
            history={history}
            latestOverlayCard={latestOverlayCard}
            onDismissOverlay={() => setLatestOverlayCard(null)}
            onQuickSummon={(x, y) => setExternalOpenPoint({ x, y, nonce: Date.now() })}
          />
        )}
      </main>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed bottom-6 left-1/2 z-[9995] -translate-x-1/2"
          >
            <div className="flex items-center gap-2.5 rounded-full bg-slate-950/88 px-4 py-2 text-white shadow-[0_14px_36px_-8px_rgba(0,0,0,0.45)] backdrop-blur-xl ring-1 ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]" />
              <span className="text-xs font-medium tracking-[-0.01em]">{toast.title}</span>
              <span className="text-[11px] text-white/55">{toast.subtitle}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In Native Host, global Alt+Click is handled by the dedicated transparent Overlay window;
          keep in-app overlay enabled for "原地试甩" button and browser usage */}
      <RadialRingOverlay
        layers={activeProfile.layers}
        activeLayerIndex={activeLayerIndex}
        onLayerChange={setActiveLayerIndex}
        trigger={config.trigger}
        onExecute={handleExecute}
        externalOpenPoint={externalOpenPoint}
      />
    </div>
  );
}
