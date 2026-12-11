import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FeasibilityBadge } from '../components/FeasibilityBadge';
import { useSeed } from '../context/SeedContext';
import { formatDate, formatDateTime, t } from '../i18n/id';
import { activeObstacle } from '../lib/routing/cost';
import { feasibilityStatus, freshnessState } from '../lib/segments';
import { countVotes } from '../lib/verification/evaluate';
import { useAppStore } from '../store/useAppStore';

export function SegmentDetail() {
  const { id } = useParams<{ id: string }>();
  const { basesMap, segments, usersMap, now } = useSeed();

  const profile = useAppStore((s) => s.profile);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const reports = useAppStore((s) => s.reports);
  const votes = useAppStore((s) => s.votes);
  const audit = useAppStore((s) => s.audit);
  const castVote = useAppStore((s) => s.castVote);

  const [feedback, setFeedback] = useState<string | null>(null);

  const segment = segments.find((s) => s.id === id);

  if (!segment) {
    return (
      <section className="mx-auto max-w-lg rounded-md border border-[#D4D2CC] bg-white p-6">
        <h1 className="text-xl font-bold text-[#18181B]">{t.segment.notFound}</h1>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-[#0F5C52] underline">
          {t.errors.backToMap}
        </Link>
      </section>
    );
  }

  const status = feasibilityStatus(segment, profile, now);
  const freshness = freshnessState(segment, now);
  const obstacle = activeObstacle(segment, now);
  const segmentAudit = audit.filter((a) => a.segmentId === segment.id).reverse();
  const pendingReports = reports.filter((r) => r.segmentId === segment.id && r.status === 'pending');
  const currentUserName = usersMap.get(currentUserId)?.name ?? currentUserId;

  const handleVote = (reportId: string, kind: 'agree' | 'disagree') => {
    const res = castVote(reportId, kind, basesMap);
    if (!res.ok) {
      setFeedback(res.error === 'NOT_FOUND' ? t.errors.notFound : t.voteErrors[res.error]);
      return;
    }
    setFeedback(t.voteDone(t.reportStatus[res.status]));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D4D2CC] pb-4">
        <div>
          <Link to="/" className="text-sm font-medium text-[#0F5C52] underline">
            {t.errors.backToMap}
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#18181B]">
            {t.segment.title(segment.id)}
          </h1>
          <p className="mt-1 text-xs text-[#52525B]">{t.segment.source}</p>
        </div>
        <Link
          to={`/lapor?segmen=${encodeURIComponent(segment.id)}`}
          className="inline-flex min-h-[44px] items-center rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
        >
          {t.segment.report}
        </Link>
      </div>

      {/* Status & freshness */}
      <section className="rounded-md border border-[#D4D2CC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#52525B]">{t.segment.statusFor(t.profiles[profile])}</p>
            <div className="mt-1.5">
              <FeasibilityBadge status={status} />
            </div>
          </div>
          <div className="text-right text-sm">
            {segment.lastVerifiedAt ? (
              <>
                <p className="font-medium text-[#18181B]">
                  {t.segment.lastVerified(formatDate(segment.lastVerifiedAt))}
                </p>
                {freshness === 'stale' && (
                  <p className="text-xs font-medium text-[#9A3412]">{t.segment.stale}</p>
                )}
              </>
            ) : (
              <p className="font-medium text-[#52525B]">{t.segment.notVerified}</p>
            )}
          </div>
        </div>

        <h2 className="mt-5 border-t border-[#E5E3DD] pt-4 text-base font-bold text-[#18181B]">
          {t.segment.attributes}
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">{t.segment.length}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[#18181B]">
              {t.units.meters(segment.lengthM)}
            </dd>
          </div>
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">
              {t.segment.slope} <span className="font-normal">{t.segment.slopeHint}</span>
            </dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[#18181B]">
              {segment.slopePct !== null ? t.units.percent(segment.slopePct) : t.segment.unknownValue}
            </dd>
          </div>
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">{t.segment.width}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[#18181B]">
              {segment.widthCm !== null ? t.units.cm(segment.widthCm) : t.segment.unknownValue}
            </dd>
          </div>
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">{t.segment.surface}</dt>
            <dd className="mt-0.5 font-semibold text-[#18181B]">{t.surface[segment.surface]}</dd>
          </div>
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">{t.segment.obstacle}</dt>
            <dd className="mt-0.5 font-semibold text-[#18181B]">
              {t.obstacle[obstacle]}
              {obstacle !== 'none' && segment.obstacleExpiresAt && (
                <span className="block text-xs font-normal text-[#52525B]">
                  {t.segment.obstacleUntil(formatDate(segment.obstacleExpiresAt))}
                </span>
              )}
            </dd>
          </div>
          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <dt className="text-xs text-[#52525B]">{t.segment.stairs}</dt>
            <dd className="mt-0.5 font-semibold text-[#18181B]">
              {segment.hasStairs ? t.segment.yes : t.segment.no}
            </dd>
          </div>
        </dl>
      </section>

      {/* Pending reports for confirmation */}
      <section className="rounded-md border border-[#D4D2CC] bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[#18181B]">{t.segment.pending}</h2>
          <p className="text-xs text-[#52525B]">{t.segment.voteAs(currentUserName)}</p>
        </div>

        {feedback && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 rounded border border-[#0F5C52] bg-[#E6F2F0] px-3 py-2 text-sm text-[#18181B]"
          >
            {feedback}
          </p>
        )}

        {pendingReports.length === 0 ? (
          <p className="mt-3 text-sm text-[#52525B]">{t.segment.pendingEmpty}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pendingReports.map((r) => {
              const counts = countVotes(r, votes);
              return (
                <li key={r.id} className="rounded border border-[#D4D2CC] bg-[#FAF9F6] p-4 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#18181B]">
                      {usersMap.get(r.authorId)?.name ?? r.authorId}
                    </span>
                    <span className="text-xs text-[#52525B]">{formatDateTime(r.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-[#18181B]">
                    {[
                      r.slopePct !== undefined ? `${t.segment.slope}: ${t.units.percent(r.slopePct)}` : null,
                      r.widthCm !== undefined ? `${t.segment.width}: ${t.units.cm(r.widthCm)}` : null,
                      r.surface !== undefined ? `${t.segment.surface}: ${t.surface[r.surface]}` : null,
                      r.obstacle !== undefined ? `${t.segment.obstacle}: ${t.obstacle[r.obstacle]}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {r.note && <p className="mt-1 text-[#52525B]">{r.note}</p>}
                  <p className="mt-2 text-xs font-medium text-[#52525B]">
                    {t.segment.votesSummary(counts.agree, counts.disagree)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleVote(r.id, 'agree')}
                      className="min-h-[44px] rounded border border-[#0F5C52] bg-[#0F5C52] px-4 text-sm font-medium text-white hover:bg-[#0B473F]"
                    >
                      {t.segment.agree}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(r.id, 'disagree')}
                      className="min-h-[44px] rounded border border-[#71717A] bg-white px-4 text-sm font-medium text-[#18181B] hover:bg-[#F2F0EB]"
                    >
                      {t.segment.disagree}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Audit log */}
      <section className="rounded-md border border-[#D4D2CC] bg-white p-5">
        <h2 className="text-base font-bold text-[#18181B]">{t.segment.audit}</h2>
        {segmentAudit.length === 0 ? (
          <p className="mt-2 text-sm text-[#52525B]">{t.segment.auditEmpty}</p>
        ) : (
          <ul className="mt-3 space-y-2.5 text-sm">
            {segmentAudit.map((entry) => (
              <li key={entry.id} className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
                <p className="text-xs font-medium text-[#52525B]">{formatDateTime(entry.at)}</p>
                <ul className="mt-1 space-y-0.5 text-[#18181B]">
                  {Object.entries(entry.changed).map(([field, diff]) => (
                    <li key={field}>
                      {t.segment.auditChange(
                        t.auditFields[field] ?? field,
                        String(diff.from ?? t.segment.unknownValue),
                        String(diff.to ?? t.segment.unknownValue),
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
