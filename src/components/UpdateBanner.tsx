import { t } from '../i18n/id';

export interface RouteUpdateNotice {
  oldDistanceM: number;
  newDistanceM: number | null;
  oldScore: number;
  newScore: number | null;
}

interface Props {
  notice: RouteUpdateNotice;
  onDismiss: () => void;
}

export function UpdateBanner({ notice, onDismiss }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start justify-between gap-3 rounded-md border border-[#0F5C52] bg-[#E6F2F0] px-4 py-3 text-sm text-[#18181B]"
    >
      <div className="space-y-0.5">
        <p className="font-semibold text-[#0F5C52]">{t.banner.title}</p>
        <p className="tabular-nums text-[#18181B]">
          {notice.newDistanceM !== null && notice.newScore !== null
            ? t.banner.compare(
                t.units.meters(notice.oldDistanceM),
                t.units.meters(notice.newDistanceM),
                notice.oldScore,
                notice.newScore,
              )
            : t.banner.noRoute}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t.banner.dismiss}
        className="min-h-[44px] min-w-[44px] shrink-0 rounded border border-[#0F5C52]/30 px-3 text-sm font-medium text-[#0F5C52] hover:bg-[#0F5C52]/10"
      >
        {t.common.close}
      </button>
    </div>
  );
}
