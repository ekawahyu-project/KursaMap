import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RoleGate } from '../components/RoleGate';
import { useSeed } from '../context/SeedContext';
import { formatDateTime, t } from '../i18n/id';
import { countVotes } from '../lib/verification/evaluate';
import { useAppStore } from '../store/useAppStore';

export function Moderation() {
  const { basesMap, usersMap } = useSeed();
  const role = useAppStore((s) => s.role);
  const reports = useAppStore((s) => s.reports);
  const votes = useAppStore((s) => s.votes);
  const reputation = useAppStore((s) => s.reputation);
  const moderate = useAppStore((s) => s.moderate);

  const [notes, setNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  if (role !== 'moderator') {
    return <RoleGate required="moderator" />;
  }

  const pending = reports.filter((r) => r.status === 'pending');

  const handleDecision = (reportId: string, decision: 'verified' | 'rejected') => {
    moderate(reportId, decision, basesMap, notes[reportId]);
    setFeedback(decision === 'verified' ? t.moderation.approved : t.moderation.rejected);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[#D4D2CC] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.moderation.title}</h1>
        <p className="mt-1 text-sm text-[#52525B]">{t.moderation.intro}</p>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="rounded border border-[#0F5C52] bg-[#E6F2F0] px-4 py-3 text-sm font-medium text-[#18181B]"
        >
          {feedback}
        </p>
      )}

      {pending.length === 0 ? (
        <section className="rounded-md border border-[#D4D2CC] bg-white p-6">
          <p className="text-sm text-[#52525B]">{t.moderation.empty}</p>
        </section>
      ) : (
        <ul className="space-y-4">
          {pending.map((r) => {
            const counts = countVotes(r, votes);
            const author = usersMap.get(r.authorId)?.name ?? r.authorId;
            const rep = reputation[r.authorId] ?? 0;
            return (
              <li key={r.id} className="rounded-md border border-[#D4D2CC] bg-white p-5 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link
                    to={`/segmen/${r.segmentId}`}
                    className="text-base font-semibold text-[#0F5C52] underline"
                  >
                    {r.segmentId}
                  </Link>
                  <span className="text-xs text-[#52525B]">{formatDateTime(r.createdAt)}</span>
                </div>

                <p className="mt-1 text-xs text-[#52525B]">
                  {t.moderation.author}: <strong className="text-[#18181B]">{author}</strong> (reputasi{' '}
                  <span className="tabular-nums">{rep}</span>) ·{' '}
                  {t.segment.votesSummary(counts.agree, counts.disagree)}
                </p>

                <p className="mt-2 font-medium text-[#18181B]">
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
                {r.photoCount > 0 && (
                  <p className="mt-1 text-xs text-[#52525B]">{t.moderation.photos(r.photoCount)}</p>
                )}

                <div className="mt-4">
                  <label
                    htmlFor={`mod-note-${r.id}`}
                    className="block text-xs font-medium text-[#52525B]"
                  >
                    {t.moderation.note}
                  </label>
                  <input
                    id={`mod-note-${r.id}`}
                    type="text"
                    value={notes[r.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDecision(r.id, 'verified')}
                    className="min-h-[44px] rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
                  >
                    {t.moderation.approve}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(r.id, 'rejected')}
                    className="min-h-[44px] rounded border border-[#991B1B] bg-white px-4 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    {t.moderation.reject}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
