import React from 'react';
import {
  BookOpen,
  Brain,
  ClipboardList,
  Code2,
  Command,
  Download,
  Film,
  FolderPlus,
  GitBranch,
  Globe,
  Keyboard,
  Layers,
  LayoutGrid,
  Lock,
  PanelLeft,
  PanelRight,
  PenTool,
  Pin,
  Play,
  Scissors,
  Search,
  Sparkles,
  Terminal,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import type { BadgeStyle } from '../types/ring';

export const ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>
> = {
  Search,
  Sparkles,
  FolderPlus,
  LayoutGrid,
  Code2,
  Terminal,
  PenTool,
  BookOpen,
  Brain,
  Pin,
  PanelLeft,
  PanelRight,
  Zap,
  Scissors,
  VolumeX,
  ClipboardList,
  Lock,
  Command,
  Wand2,
  GitBranch,
  Film,
  Layers,
  Download,
  Globe,
  Play,
  Keyboard,
};

export const ICON_NAMES = Object.keys(ICON_MAP);

/** Warm satin mineral-metal alloys harmonizing with Warm Ivory Ceramic keycaps */
function getWarmAlloy(badge: BadgeStyle): {
  wallLit: string;
  wallMid: string;
  wallDark: string;
  accent: string;
  capTint: string;
} {
  const key = (badge.ringGlow || badge.fgColor || '').toUpperCase();
  if (key.includes('67F3') || key.includes('34D3') || key.includes('10B9') || key.includes('06B6')) {
    // Satin Sage / Verdigris Mineral
    return {
      wallLit: '#86B8AB',
      wallMid: '#5E9487',
      wallDark: '#3E6B60',
      accent: '#3F7D70',
      capTint: 'rgba(94, 148, 135, 0.11)',
    };
  }
  if (key.includes('FDE0') || key.includes('FBBF') || key.includes('F59E') || key.includes('FFB4')) {
    // Satin Brushed Brass / Honey Ochre
    return {
      wallLit: '#E5BA73',
      wallMid: '#C89242',
      wallDark: '#8D6122',
      accent: '#B87822',
      capTint: 'rgba(200, 146, 66, 0.12)',
    };
  }
  if (key.includes('7C3A') || key.includes('8B5C') || key.includes('C4B5') || key.includes('C084') || key.includes('A78B')) {
    // Satin Dusty Plum / Rose Bronze
    return {
      wallLit: '#B998B4',
      wallMid: '#8F6C8A',
      wallDark: '#61455D',
      accent: '#7D5477',
      capTint: 'rgba(143, 108, 138, 0.11)',
    };
  }
  if (key.includes('FB71') || key.includes('F43F') || key.includes('F871') || key.includes('EC48')) {
    // Satin Terracotta / Warm Copper
    return {
      wallLit: '#DC957C',
      wallMid: '#B96B52',
      wallDark: '#80422F',
      accent: '#B3593E',
      capTint: 'rgba(185, 107, 82, 0.12)',
    };
  }
  if (key.includes('38BD') || key.includes('0EA5') || key.includes('60A5') || key.includes('818C')) {
    // Satin Slate-Olive / Mineral Steel
    return {
      wallLit: '#9BB0C2',
      wallMid: '#6E879E',
      wallDark: '#485E73',
      accent: '#4F6F8A',
      capTint: 'rgba(110, 135, 158, 0.10)',
    };
  }
  // Satin Champagne Pewter / Warm Sand Aluminum
  return {
    wallLit: '#CFC6B8',
    wallMid: '#ABA08F',
    wallDark: '#7A7062',
    accent: '#8C6239',
    capTint: 'rgba(171, 160, 143, 0.10)',
  };
}

interface BadgeIconProps {
  badge: BadgeStyle;
  size?: number;
  isSubring?: boolean;
  indexNum?: number;
  subCount?: number;
  angleRad?: number;
  active?: boolean;
  className?: string;
}

const BadgeIconInner: React.FC<BadgeIconProps> = ({
  badge,
  size = 54,
  isSubring = false,
  indexNum,
  subCount,
  active = false,
  className = '',
}) => {
  const IconComp = badge.kind === 'icon' ? ICON_MAP[badge.value] || Sparkles : null;
  const alloy = getWarmAlloy(badge);
  const iconSize = Math.round(size * 0.39);
  const blockDepth = size >= 46 ? 8 : 5;
  const radius = size >= 46 ? 11 : 8;

  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        width: size,
        height: size + blockDepth,
      }}
    >
      {/* Warm grounded ambient occlusion contact shadow */}
      <div
        className="pointer-events-none absolute inset-x-[3px] -bottom-[3px] rounded-[12px] transition-all duration-100"
        style={{
          height: size * 0.50,
          background: 'rgba(46, 36, 24, 0.32)',
          filter: 'blur(6px)',
          transform: active ? 'scale(1.06) translateY(3px)' : 'scale(0.98)',
          opacity: active ? 0.78 : 0.52,
        }}
      />

      {/* 3D Extruded Satin Mineral-Metal Skirt */}
      <div
        className="anodized-grain absolute inset-x-0 bottom-0 overflow-hidden transition-transform duration-100 ease-out"
        style={{
          height: size,
          borderRadius: radius,
          background: `linear-gradient(90deg, ${alloy.wallDark} 0%, ${alloy.wallMid} 16%, ${alloy.wallLit} 40%, ${alloy.wallMid} 76%, ${alloy.wallDark} 100%)`,
          boxShadow: active
            ? `0 0 0 1px rgba(68,56,42,0.22), 0 8px 18px -4px ${alloy.wallMid}70, inset 0 -2px 2px rgba(45,35,24,0.28)`
            : `0 0 0 1px rgba(68,56,42,0.18), inset 0 -2px 2px rgba(45,35,24,0.24)`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
          style={{ background: 'rgba(45,35,24,0.22)' }}
        />
      </div>

      {/* Warm Ivory Ceramic / Satin Cream-Titanium CNC Top Cap */}
      <div
        className="anodized-grain relative flex flex-col items-center justify-center overflow-hidden transition-transform duration-100 ease-out"
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          transform: active ? 'translate3d(0, -3px, 0)' : 'translate3d(0, 0, 0)',
          background: 'linear-gradient(152deg, #FFFEFB 0%, #F7F3EA 50%, #ECE5D8 100%)',
          color: '#25201B',
          boxShadow: active
            ? `0 0 0 1.5px ${alloy.accent}, inset 0 1.5px 0 rgba(255,255,255,1), inset 1px 0 0 rgba(255,255,255,0.7), inset 0 -2px 3px rgba(68,56,42,0.12)`
            : `0 0 0 1px rgba(68,56,42,0.13), inset 0 1.5px 0 rgba(255,255,255,0.98), inset 1px 0 0 rgba(255,255,255,0.6), inset 0 -2px 2px rgba(68,56,42,0.09)`,
        }}
      >
        {/* Subtle concave milled ceramic finger-dish */}
        <div
          className="pointer-events-none absolute inset-[4px] rounded-[8px]"
          style={{
            background: `radial-gradient(circle at 66% 74%, ${alloy.capTint} 0%, rgba(255,255,255,0.55) 75%)`,
            boxShadow: 'inset 0 1px 2px rgba(68,56,42,0.07), inset 0 -1px 1px rgba(255,255,255,0.8)',
          }}
        />

        {/* Top-left Monospace Index */}
        {indexNum !== undefined && size >= 46 && (
          <span
            className="font-mono-num pointer-events-none absolute left-[6px] top-[4px] text-[8.5px] font-semibold leading-none tracking-tight"
            style={{ color: 'rgba(92, 79, 64, 0.56)' }}
          >
            {String(indexNum).padStart(2, '0')}
          </span>
        )}

        {/* Top-right Sub-Ring Warm Terracotta / Brass Micro-Indicator */}
        {isSubring && size >= 40 && (
          <span
            className="font-mono-num pointer-events-none absolute right-[5px] top-[4px] flex items-center gap-[2px] text-[8px] font-bold leading-none"
            style={{ color: alloy.accent }}
          >
            <span
              className="inline-block h-[4.5px] w-[4.5px] rounded-full"
              style={{
                background: alloy.accent,
                boxShadow: active ? `0 0 6px ${alloy.accent}99` : 'none',
              }}
            />
            {subCount ? subCount : ''}
          </span>
        )}

        {/* Crisp Espresso Ink Engraved Glyph / Emoji / Icon */}
        {badge.kind === 'glyph' && (
          <span
            className="relative font-bold leading-none tracking-[-0.02em]"
            style={{
              fontSize: Math.round(size * 0.40),
              marginTop: indexNum !== undefined && size >= 46 ? 3 : 0,
              color: active ? alloy.accent : '#25201B',
              textShadow: '0 1px 0 rgba(255,255,255,0.9)',
            }}
          >
            {badge.value.slice(0, 2)}
          </span>
        )}

        {badge.kind === 'emoji' && (
          <span
            className="relative leading-none"
            style={{
              fontSize: Math.round(size * 0.41),
              marginTop: indexNum !== undefined && size >= 46 ? 3 : 0,
            }}
          >
            {badge.value}
          </span>
        )}

        {badge.kind === 'icon' && IconComp && (
          <IconComp
            className="relative"
            strokeWidth={1.9}
            style={{
              width: iconSize,
              height: iconSize,
              marginTop: indexNum !== undefined && size >= 46 ? 3 : 0,
              color: active ? alloy.accent : '#2F2821',
            }}
          />
        )}

        {/* Recessed Satin Alloy Inlay Bar along bottom lip */}
        <div
          className="pointer-events-none absolute inset-x-[9px] bottom-[3px] h-[2px] rounded-full"
          style={{
            background: active ? alloy.accent : alloy.wallMid,
            opacity: active ? 1 : 0.85,
          }}
        />
      </div>
    </div>
  );
};

export const BadgeIcon = React.memo(BadgeIconInner);
