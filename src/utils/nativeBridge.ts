import type { AuraConfig, RingSlot } from '../types/ring';

interface WebView2Host {
  postMessage: (msg: unknown) => void;
  addEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
  removeEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
}

declare global {
  interface Window {
    chrome?: {
      webview?: WebView2Host;
    };
    __AURARING_PERF__?: {
      pointerMoveEvents: number;
      reactCommitsDuringMove: number;
      maxFrameMs: number;
      avgFrameMs: number;
    };
  }
}

export function isNativeHost(): boolean {
  return typeof window !== 'undefined' && Boolean(window.chrome?.webview);
}

export function isOverlayWindow(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mode') === 'overlay';
}

export function postNativeMessage(payload: Record<string, unknown>) {
  try {
    window.chrome?.webview?.postMessage(payload);
  } catch {
    // ignore outside native host
  }
}

export function syncConfigToNative(config: AuraConfig) {
  postNativeMessage({ type: 'sync_config', config });
}

export function executeNativeAction(slot: RingSlot, parentLabel?: string, layerName?: string) {
  postNativeMessage({
    type: 'execute_action',
    slot,
    parentLabel: parentLabel || '',
    layerName: layerName || '',
  });
}

export function notifyOverlayClosed() {
  postNativeMessage({ type: 'overlay_closed' });
}

export function requestOpenStudio() {
  postNativeMessage({ type: 'open_studio' });
}
