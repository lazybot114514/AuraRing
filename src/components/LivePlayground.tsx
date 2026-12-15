import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Check, Copy, Play, X } from 'lucide-react';
import type { ExecutionEvent, RingLayer, TriggerMode } from '../types/ring';
import { BadgeIcon } from './BadgeIcon';

interface LivePlaygroundProps {
  layers: RingLayer[];
  activeLayerIndex: number;
  trigger: TriggerMode;
  chatDraft: string;
  onChangeChatDraft: (val: string) => void;
  history: ExecutionEvent[];
  latestOverlayCard: ExecutionEvent | null;
  onDismissOverlay: () => void;
  onQuickSummon: (x: number, y: number) => void;
}

const TRIGGER_LABELS: Record<TriggerMode, string> = {
  'alt-left': 'Alt + 左键',
  'alt-right': 'Alt + 右键',
  'middle-click': '鼠标中键',
};

const SAMPLE_PROPOSAL = `我们计划推出一款极轻量（< 6 MB）、免硬件绑定的开源桌面效率轮盘 AuraRing。

相比传统 Electron 轮盘与绑定罗技鼠标的 Actions Ring，AuraRing 主打「零延迟双层连甩 + 滚轮切盘 + AI 划词思维镜头」，让你在任意软件里不离开光标、不切窗口，一甩即完成深度思考、润色翻译与窗口调度。`;

export const LivePlayground: React.FC<LivePlaygroundProps> = ({
  layers,
  activeLayerIndex,
  trigger,
  chatDraft,
  onChangeChatDraft,
  history,
  latestOverlayCard,
  onDismissOverlay,
  onQuickSummon,
}) => {
  const [docText, setDocText] = useState(SAMPLE_PROPOSAL);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: '在左侧划选任意句子，按住 Alt + 鼠标左键 向外连甩入「思 → 最强反驳」，或滚动滚轮切换 3 套场景盘。',
    },
  ]);

  const handleSendChat = () => {
    if (!chatDraft.trim()) return;
    const prompt = chatDraft.trim();
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: prompt },
      {
        role: 'assistant',
        text: `已捕获轮盘指令（${prompt.length} 字）。接入 Tauri 2 后，这一步将直接无焦点回填至你正在输入的任意 Windows 应用。`,
      },
    ]);
    onChangeChatDraft('');
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const currentLayer = layers[activeLayerIndex] || layers[0];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden px-5 pb-5 pt-1">
      {/* Main Serene Two-Pane Floating Glass Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Minimalist Precision Document Canvas */}
        <div className="hud-panel flex min-h-0 flex-col overflow-hidden rounded-[18px] lg:col-span-7">
          <div className="hairline-b flex items-center justify-between px-6 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="text-[13px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-white">
                提案草稿
              </span>
              <span className="text-xs text-slate-400">划词后直接呼出轮盘</span>
            </div>
            <span className="text-[11px] font-medium text-slate-400">
              当前层 · <span className="text-slate-700 dark:text-slate-200">{currentLayer?.name}</span>
            </span>
          </div>

          <textarea
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            className="flex-1 resize-none bg-transparent px-7 py-6 text-[15px] leading-8 tracking-[-0.01em] text-slate-700 outline-none dark:text-slate-200"
          />

          {/* Floating AI Result Sheet inside the Note Canvas */}
          <AnimatePresence>
            {latestOverlayCard && (
              <motion.div
                initial={{ opacity: 0, y: 16, scale: 0.96, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: 10, scale: 0.97, filter: 'blur(4px)' }}
                transition={{ type: 'spring', duration: 0.32, bounce: 0.06 }}
                className="hud-chip mx-4 mb-4 rounded-[14px] p-4"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <BadgeIcon badge={latestOverlayCard.slot.badge} size={28} />
                    <span className="text-xs font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                      {latestOverlayCard.parentLabel
                        ? `${latestOverlayCard.parentLabel} · ${latestOverlayCard.slot.label}`
                        : latestOverlayCard.slot.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          latestOverlayCard.id,
                          latestOverlayCard.resultText || latestOverlayCard.slot.payload
                        )
                      }
                      className="tactile-press flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      {copiedId === latestOverlayCard.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" /> 已复制
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> 复制
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onDismissOverlay}
                      className="tactile-press flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-black/5 hover:text-slate-800 dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {latestOverlayCard.resultText}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Minimal AI Input Target + Quiet Activity Stream */}
        <div className="flex min-h-0 flex-col gap-4 lg:col-span-5">
          <div className="hud-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px]">
            <div className="hairline-b flex items-center justify-between px-5 py-3.5">
              <span className="text-[13px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-white">
                AI 对话接收区
              </span>
              <span className="text-[11px] text-slate-400">提示词自动回填</span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] whitespace-pre-wrap rounded-[18px] px-4 py-2.5 text-[12.5px] leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-black/[0.04] text-slate-700 dark:bg-white/[0.07] dark:text-slate-200'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 pt-1">
              <div className="flex items-end gap-2 rounded-[20px] bg-white/75 p-2 shadow-[0_0_0_0.5px_rgba(0,0,0,0.06)] dark:bg-white/[0.06] dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.1)]">
                <textarea
                  rows={2}
                  value={chatDraft}
                  onChange={(e) => onChangeChatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  placeholder={`按住 ${TRIGGER_LABELS[trigger]} 甩出任意提示词...`}
                  className="flex-1 resize-none bg-transparent px-2 py-1 text-xs leading-relaxed text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  aria-label="发送"
                  className="tactile-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700 dark:bg-white dark:text-slate-950"
                >
                  <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>
            </div>
          </div>

          {/* Compact Quiet Activity Feed */}
          <div className="hud-panel flex h-[146px] flex-col overflow-hidden rounded-[16px]">
            <div className="hairline-b flex items-center justify-between px-5 py-2.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">触发记录</span>
              <span className="text-[11px] tabular-nums text-slate-400">{history.length}</span>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
              {history.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[11.5px] text-slate-400">
                  暂无记录 · 随时按住 {TRIGGER_LABELS[trigger]} 试甩
                </div>
              ) : (
                history.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-xs transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                  >
                    <BadgeIcon badge={ev.slot.badge} size={24} />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                      {ev.parentLabel ? `${ev.parentLabel} › ${ev.slot.label}` : ev.slot.label}
                    </span>
                    <span className="ml-auto shrink-0 text-[10.5px] tabular-nums text-slate-400">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Bottom Gesture Hint Dock */}
      <div className="mt-4 flex justify-center">
        <div className="hud-chip flex items-center gap-3 rounded-[14px] py-1.5 pl-4 pr-1.5 text-xs text-slate-500 dark:text-[#9ea8c2]">
          <span>
            按住{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {TRIGGER_LABELS[trigger]}
            </strong>{' '}
            呼出 · 甩过「思」入子环 · 滚轮切层
          </span>
          <button
            type="button"
            onClick={() => onQuickSummon(window.innerWidth * 0.48, window.innerHeight * 0.48)}
            className="tactile-press flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
          >
            <Play className="h-3 w-3 fill-current" />
            点此呼出体验
          </button>
        </div>
      </div>
    </div>
  );
};
