import React from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Headphones,
  Mic,
  PenTool,
  Sparkles,
} from 'lucide-react';

export type SkillKind =
  | 'listening'
  | 'speaking'
  | 'writing'
  | 'reading'
  | 'grammar'
  | 'vocabulary'
  | 'assessment';

const SKILL_ICON_CONFIG: Record<
  SkillKind,
  { bgClass: string; textClass: string; borderClass: string }
> = {
  listening: {
    bgClass: 'bg-blue-50',
    textClass: 'text-[#1D4ED8]',
    borderClass: 'border-blue-100',
  },
  speaking: {
    bgClass: 'bg-emerald-50',
    textClass: 'text-[#059669]',
    borderClass: 'border-emerald-100',
  },
  writing: {
    bgClass: 'bg-amber-50',
    textClass: 'text-[#D97706]',
    borderClass: 'border-amber-100',
  },
  reading: {
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-800',
    borderClass: 'border-slate-200',
  },
  grammar: {
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-100',
  },
  vocabulary: {
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-700',
    borderClass: 'border-teal-100',
  },
  assessment: {
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
  },
};

export const SkillIconBadge: React.FC<{
  skill: SkillKind;
  size?: 'sm' | 'md';
}> = ({ skill, size = 'md' }) => {
  const cfg = SKILL_ICON_CONFIG[skill] || SKILL_ICON_CONFIG.grammar;
  const boxSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  const renderIcon = () => {
    switch (skill) {
      case 'listening':
        return <Headphones className={iconSize} />;
      case 'speaking':
        return <Mic className={iconSize} />;
      case 'writing':
        return <PenTool className={iconSize} />;
      case 'reading':
        return <BookOpen className={iconSize} />;
      case 'assessment':
        return <ClipboardCheck className={iconSize} />;
      default:
        return <Sparkles className={iconSize} />;
    }
  };

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 border ${boxSize} ${cfg.bgClass} ${cfg.textClass} ${cfg.borderClass}`}
    >
      {renderIcon()}
    </span>
  );
};

export const RadialProgressRing: React.FC<{
  value: number;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
  label?: string;
  sublabel?: string;
}> = ({
  value,
  size = 84,
  strokeWidth = 7,
  accentColor = '#1D4ED8',
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="inline-flex items-center gap-3.5 shrink-0">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </svg>
        <span className="absolute font-mono text-sm font-semibold text-slate-900 tabular-nums">
          {clamped}%
        </span>
      </div>
      {(label || sublabel) && (
        <div>
          {label && (
            <p className="text-xs font-semibold text-slate-800">{label}</p>
          )}
          {sublabel && (
            <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              {sublabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
