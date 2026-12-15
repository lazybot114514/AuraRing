export type BadgeKind = 'glyph' | 'emoji' | 'icon';

export interface BadgeStyle {
  kind: BadgeKind;
  value: string;
  fgColor: string;
  bgColor: string;
  ringGlow?: string;
}

export type ActionKind =
  | 'prompt'
  | 'ai_pipeline'
  | 'launch'
  | 'shortcut'
  | 'system'
  | 'subring';

export type AiExecutionMode = 'insert' | 'overlay' | 'replace';

export interface RingSlot {
  id: string;
  label: string;
  shortDesc?: string;
  badge: BadgeStyle;
  kind: ActionKind;
  payload: string;
  aiMode?: AiExecutionMode;
  children?: RingSlot[];
}

export interface RingLayer {
  id: string;
  name: string;
  accentColor: string;
  slots: RingSlot[];
}

export interface AppProfile {
  id: string;
  name: string;
  shortTag: string;
  icon: string;
  accentColor: string;
  layers: RingLayer[];
}

export type TriggerMode = 'alt-left' | 'alt-right' | 'middle-click';

export interface AuraConfig {
  version: '1.0';
  trigger: TriggerMode;
  soundEnabled: boolean;
  theme: 'light' | 'dark';
  activeProfileId: string;
  profiles: AppProfile[];
}

export interface ActionTemplate {
  id: string;
  category: string;
  label: string;
  shortDesc: string;
  badge: BadgeStyle;
  kind: ActionKind;
  payload: string;
  aiMode?: AiExecutionMode;
  children?: RingSlot[];
}

export interface ExecutionEvent {
  id: string;
  timestamp: number;
  slot: RingSlot;
  parentLabel?: string;
  layerName: string;
  selectedText?: string;
  resultText?: string;
}
