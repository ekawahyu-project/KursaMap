import { Link } from 'react-router-dom';
import { useSeed } from '../context/SeedContext';
import { formatDateTime, t } from '../i18n/id';
import { useAppStore } from '../store/useAppStore';
import type { ReportStatus } from '../types';

const STATUS_STYLES: Record<ReportStatus, string> = {
  pending: 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]',
  verified: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  rejected: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  expired: 'bg-[#E4E4E7] text-[#3F3F46] border-[#D4D4D8]',
};

export function MyReports() {
  const { usersMap } = useSeed();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const reputation = useAppStore((s) => s.reputation);
  const reports = useAppStore((s) => s.reports);

  const myReports = reports.filter((r) => r.authorId === currentUserId);
  const userName = usersMap.get(currentUserId)?.name ?? currentUserId;
  const userRep = reputation[currentUserId] ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D4D2CC] pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.myReports.title}</h1>
          <p className="mt-1 text-sm text-[#52525B]">{userName}</p>
        </div>
        <div className="rounded border border-[#D4D2CC] bg-white px-4 py-2.5 text-right">
          <p className="tabular-nums text-base font-bold text-[#0F5C52]">
            {t.myReports.reputation(userRep)}
          </p>
          <p className="text-xs text-[#52525B]">{t.myReports.reputationHint}</p>
        </div>
      </div>

      {myReports.length === 0 ? (
        <section className="rounded-md border border-[#D4D2CC] bg-white p-6">
          <p className="text-sm text-[#52525B]">{t.myReports.empty}</p>
          <Link
            to="/lapor"
            className="mt-4 inline-flex min-h-[44px] items-center rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            {t.myReports.makeReport}
          </Link>
        </section>
      ) : (
        <ul className="space-y-3">
          {myReports.map((r) => (
            <li key={r.id} className="rounded-md border border-[#D4D2CC] bg-white p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/segmen/${r.segmentId}`}
                  className="font-semibold text-[#0F5C52] underline"
                >
                  {r.segmentId}
                </Link>
                <span className={`rounded border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[r.status]}`}>
                  {t.reportStatus[r.status]}
                </span>
              </div>

              <p className="mt-2 text-[#18181B]">
                <span className="font-medium">{t.myReports.changes}: </span>
                {[
                  r.slopePct !== undefined ? `${t.segment.slope} ${t.units.percent(r.slopePct)}` : null,
                  r.widthCm !== undefined ? `${t.segment.width} ${t.units.cm(r.widthCm)}` : null,
                  r.surface !== undefined ? `${t.segment.surface} ${t.surface[r.surface]}` : null,
                  r.obstacle !== undefined ? `${t.segment.obstacle} ${t.obstacle[r.obstacle]}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>

              {r.note && <p className="mt-1 text-[#52525B]">{r.note}</p>}
              {r.reviewNote && (
                <p className="mt-1 text-xs text-[#52525B]">
                  <span className="font-semibold">{t.myReports.review}: </span>
                  {r.reviewNote}
                </p>
              )}
              <p className="mt-2 text-xs text-[#52525B]">
                {t.myReports.created}: {formatDateTime(r.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
