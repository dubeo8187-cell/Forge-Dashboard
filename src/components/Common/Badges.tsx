import React from 'react';
import { PLATFORM_META, STATUS_META } from '../../data/platformComparison';
import { SKILL_CATEGORY_META, SKILL_MAP } from '../../data/skillTaxonomy';
import { PlatformKey, PresenceStatus } from '../../data/types';

export const StatusBadge: React.FC<{ status: PresenceStatus; compact?: boolean }> = ({
  status,
  compact,
}) => {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium whitespace-nowrap ${
        compact ? 'text-[10px]' : 'text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      {compact ? meta.short : meta.label}
    </span>
  );
};

export const PlatformPill: React.FC<{ platform: PlatformKey }> = ({ platform }) => {
  const meta = PLATFORM_META[platform];
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap"
      style={{
        backgroundColor: `${meta.color}14`,
        color: meta.color,
        border: `1px solid ${meta.color}30`,
      }}
    >
      {meta.shortLabel}
    </span>
  );
};

export const SkillPill: React.FC<{ skillId: string; showCode?: boolean }> = ({
  skillId,
  showCode,
}) => {
  const sk = SKILL_MAP[skillId];
  if (!sk) return null;
  const cat = SKILL_CATEGORY_META[sk.category];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
      title={`${sk.name} — ${sk.taxonomySource}: ${sk.taxonomyCode}`}
    >
      <span>{sk.name}</span>
      {showCode && (
        <span className="font-mono text-[9px] opacity-75">
          {sk.taxonomySource}:{sk.taxonomyCode}
        </span>
      )}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: number; size?: 'sm' | 'md' }> = ({
  priority,
  size = 'sm',
}) => (
  <span
    className={`inline-flex items-center justify-center rounded-lg bg-slate-900 font-mono font-bold text-amber-400 shadow-xs ${
      size === 'md' ? 'h-9 w-9 text-sm' : 'h-6 w-6 text-xs'
    }`}
  >
    #{priority}
  </span>
);
