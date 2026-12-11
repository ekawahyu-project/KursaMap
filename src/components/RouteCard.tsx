import { Link } from 'react-router-dom';
import { t } from '../i18n/id';
import type { RouteResult } from '../types';

interface Props {
  route: RouteResult;
  selected: boolean;
  onSelect: () => void;
}

export function RouteCard({ route, selected, onSelect }: Props) {
  return (
    <article
      className={`rounded-md border bg-white transition-colors ${
        selected ? 'border-2 border-[#0F5C52]' : 'border-[#D4D2CC] hover:border-[#71717A]'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={t.home.selectRoute(route.label)}
        className="w-full p-4 text-left"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-[#18181B]">{route.label}</h3>
          <span className="tabular-nums text-sm font-semibold text-[#0F5C52]">
            {t.home.score}: {t.home.scoreOf(route.accessibilityScore)}
          </span>
        </div>

        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#52525B] tabular-nums">
          <div>
            <dt className="inline">{t.home.distance}: </dt>
            <dd className="inline font-medium text-[#18181B]">{t.units.meters(route.distanceM)}</dd>
          </div>
          <div>
            <dt className="inline">{t.home.duration}: </dt>
            <dd className="inline font-medium text-[#18181B]">{t.units.minutes(route.estimatedMinutes)}</dd>
          </div>
        </dl>

        {route.unverifiedSegmentCount > 0 && (
          <p className="mt-2 text-xs font-medium text-[#9A3412]">
            <span aria-hidden="true">⚠ </span>
            {t.home.unverified(route.unverifiedSegmentCount)}
          </p>
        )}

        {selected && (
          <p className="mt-2 text-xs font-semibold text-[#0F5C52]">{t.home.selected}</p>
        )}
      </button>

      {selected && (
        <div className="border-t border-[#E5E3DD] px-4 py-3 text-sm">
          <p className="font-medium text-[#18181B]">{t.home.difficultPoints}</p>
          {route.difficultPoints.length === 0 ? (
            <p className="mt-1 text-[#52525B]">{t.home.noDifficult}</p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {route.difficultPoints.map((dp) => (
                <li key={dp.segmentId} className="flex flex-wrap items-baseline justify-between gap-2 text-[#52525B]">
                  <span>
                    <span aria-hidden="true" className="mr-1 font-bold text-[#9A3412]">
                      ⚠
                    </span>
                    {dp.reason}
                  </span>
                  <Link
                    to={`/segmen/${dp.segmentId}`}
                    className="text-xs font-medium text-[#0F5C52] underline hover:text-[#0B473F]"
                  >
                    {dp.segmentId}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
