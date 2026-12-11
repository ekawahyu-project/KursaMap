import { t } from '../i18n/id';
import type { Feasibility } from '../types';

const STYLES: Record<Feasibility, string> = {
  ok: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  difficult: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]',
  impassable: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  unknown: 'bg-[#E4E4E7] text-[#3F3F46] border-[#D4D4D8]',
};

interface Props {
  status: Feasibility;
  compact?: boolean;
}

/** Displays feasibility with color + icon + text (never color alone, PRD 7.3). */
export function FeasibilityBadge({ status, compact = false }: Props) {
  const meta = t.feasibility[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium ${STYLES[status]} ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
      }`}
    >
      <span aria-hidden="true" className="font-bold leading-none">
        {meta.icon}
      </span>
      <span>{meta.text}</span>
    </span>
  );
}
