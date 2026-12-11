import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSeed } from '../context/SeedContext';
import { formatDateTime, t } from '../i18n/id';
import { computeRoutes } from '../lib/routing/route';
import { MS_PER_DAY } from '../lib/time';
import { useAppStore } from '../store/useAppStore';

interface Props {
  open: boolean;
  onClose: () => void;
}

const ADVANCE_OPTIONS = [1, 7, 30, 91];

export function DemoPanel({ open, onClose }: Props) {
  const navigate = useNavigate();
  const { seed, basesMap, segments, graph, usersMap, now } = useSeed();

  const currentUserId = useAppStore((s) => s.currentUserId);
  const reputation = useAppStore((s) => s.reputation);
  const reports = useAppStore((s) => s.reports);
  const timeOffsetMs = useAppStore((s) => s.timeOffsetMs);
  const profile = useAppStore((s) => s.profile);

  const switchUser = useAppStore((s) => s.switchUser);
  const castVote = useAppStore((s) => s.castVote);
  const advanceTime = useAppStore((s) => s.advanceTime);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const setActiveRoute = useAppStore((s) => s.setActiveRoute);

  const pendingReports = reports.filter((r) => r.status === 'pending');

  const [selectedReportId, setSelectedReportId] = useState('');
  const [voterId, setVoterId] = useState('u2');
  const [voteKind, setVoteKind] = useState<'agree' | 'disagree'>('agree');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (pendingReports.length > 0 && !pendingReports.some((r) => r.id === selectedReportId)) {
      setSelectedReportId(pendingReports[0]!.id);
    }
  }, [pendingReports, selectedReportId]);

  if (!open || !seed) return null;

  const offsetDays = Math.round(timeOffsetMs / MS_PER_DAY);

  const handleLoadScenario = () => {
    const poiA = seed.pois.find((p) => p.id === 'poi-a');
    const poiB = seed.pois.find((p) => p.id === 'poi-b');
    if (!poiA || !poiB) return;

    const outcome = computeRoutes({
      nodes: seed.nodes,
      segments,
      origin: { lat: poiA.lat, lng: poiA.lng },
      destination: { lat: poiB.lat, lng: poiB.lng },
      profile,
      now,
      graph: graph ?? undefined,
    });
    const first = outcome.ok ? outcome.routes[0] : undefined;
    setActiveRoute({
      origin: { lat: poiA.lat, lng: poiA.lng, label: poiA.name, poiId: poiA.id },
      destination: { lat: poiB.lat, lng: poiB.lng, label: poiB.name, poiId: poiB.id },
      profile,
      selectedId: first?.id ?? 'most_accessible',
      segmentIds: first?.segmentIds ?? [],
      distanceM: first?.distanceM ?? 0,
      score: first?.accessibilityScore ?? 0,
    });
    setFeedback(t.demo.scenarioLoaded);
    navigate('/');
    onClose();
  };

  const handleVote = () => {
    if (!selectedReportId) return;
    const res = castVote(selectedReportId, voteKind, basesMap, voterId);
    if (!res.ok) {
      setFeedback(res.error === 'NOT_FOUND' ? t.errors.notFound : t.voteErrors[res.error]);
      return;
    }
    setFeedback(t.voteDone(t.reportStatus[res.status]));
  };

  const handleReset = () => {
    resetDemo(seed);
    setConfirmReset(false);
    setFeedback(t.demo.resetDone);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="presentation" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-panel-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[#D4D2CC] bg-white p-5"
      >
        <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-3">
          <h2 id="demo-panel-title" className="text-lg font-bold text-[#18181B]">
            {t.demo.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.demo.close}
            className="min-h-[44px] min-w-[44px] rounded border border-[#D4D2CC] px-3 text-sm font-medium text-[#18181B] hover:bg-[#F2F0EB]"
          >
            {t.common.close}
          </button>
        </div>

        <p className="mt-3 text-sm text-[#52525B]">{t.demo.intro}</p>

        {feedback && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 rounded border border-[#0F5C52] bg-[#E6F2F0] px-3 py-2 text-sm text-[#18181B]"
          >
            {feedback}
          </p>
        )}

        {/* Quick demo scenario */}
        <section className="mt-5 border-t border-[#E5E3DD] pt-4">
          <button
            type="button"
            onClick={handleLoadScenario}
            className="min-h-[44px] w-full rounded bg-[#0F5C52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            {t.demo.loadScenario}
          </button>
        </section>

        {/* Active user */}
        <section className="mt-5 border-t border-[#E5E3DD] pt-4">
          <label htmlFor="demo-active-user" className="block text-sm font-semibold text-[#18181B]">
            {t.demo.activeUser}
          </label>
          <select
            id="demo-active-user"
            value={currentUserId}
            onChange={(e) => switchUser(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
          >
            {seed.users.map((u) => (
              <option key={u.id} value={u.id}>
                {t.demo.userOption(u.name, reputation[u.id] ?? u.reputation)}
              </option>
            ))}
          </select>
        </section>

        {/* Simulate confirmation */}
        <section className="mt-5 border-t border-[#E5E3DD] pt-4">
          <h3 className="text-sm font-semibold text-[#18181B]">{t.demo.simulateVote}</h3>
          {pendingReports.length === 0 ? (
            <p className="mt-2 text-sm text-[#52525B]">{t.demo.noPending}</p>
          ) : (
            <div className="mt-2 space-y-3">
              <div>
                <label htmlFor="demo-report" className="block text-xs font-medium text-[#52525B]">
                  {t.demo.pendingReport}
                </label>
                <select
                  id="demo-report"
                  value={selectedReportId}
                  onChange={(e) => setSelectedReportId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
                >
                  {pendingReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {t.demo.reportOption(r.id, r.segmentId, usersMap.get(r.authorId)?.name ?? r.authorId)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="demo-voter" className="block text-xs font-medium text-[#52525B]">
                  {t.demo.voter}
                </label>
                <select
                  id="demo-voter"
                  value={voterId}
                  onChange={(e) => setVoterId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
                >
                  {seed.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {t.demo.userOption(u.name, reputation[u.id] ?? u.reputation)}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset>
                <legend className="text-xs font-medium text-[#52525B]">{t.demo.voteType}</legend>
                <div className="mt-1 flex gap-2">
                  <label className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded border border-[#71717A] px-3 text-sm font-medium">
                    <input
                      type="radio"
                      name="demo-vote-kind"
                      value="agree"
                      checked={voteKind === 'agree'}
                      onChange={() => setVoteKind('agree')}
                    />
                    <span>{t.demo.agree}</span>
                  </label>
                  <label className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded border border-[#71717A] px-3 text-sm font-medium">
                    <input
                      type="radio"
                      name="demo-vote-kind"
                      value="disagree"
                      checked={voteKind === 'disagree'}
                      onChange={() => setVoteKind('disagree')}
                    />
                    <span>{t.demo.disagree}</span>
                  </label>
                </div>
              </fieldset>

              <button
                type="button"
                onClick={handleVote}
                className="min-h-[44px] w-full rounded border border-[#18181B] bg-[#18181B] px-4 text-sm font-medium text-white hover:bg-[#27272A]"
              >
                {t.demo.sendVote}
              </button>
            </div>
          )}
        </section>

        {/* Simulated clock */}
        <section className="mt-5 border-t border-[#E5E3DD] pt-4">
          <h3 className="text-sm font-semibold text-[#18181B]">{t.demo.time}</h3>
          <p className="mt-1 tabular-nums text-sm text-[#18181B]">{t.demo.timeNow(formatDateTime(now))}</p>
          <p className="text-xs text-[#52525B]">{t.demo.timeOffset(offsetDays)}</p>
          <p className="mt-2 text-xs font-medium text-[#52525B]">{t.demo.advanceLabel}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {ADVANCE_OPTIONS.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => advanceTime(days)}
                className="min-h-[44px] rounded border border-[#71717A] bg-white px-3 text-sm font-medium text-[#18181B] hover:bg-[#F2F0EB]"
              >
                {t.demo.advance(days)}
              </button>
            ))}
          </div>
        </section>

        {/* Reset */}
        <section className="mt-5 border-t border-[#E5E3DD] pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] w-full rounded border border-[#991B1B] bg-white px-4 text-sm font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              {t.demo.reset}
            </button>
          ) : (
            <div className="rounded border border-[#991B1B] bg-[#FEE2E2] p-3">
              <p className="text-sm font-semibold text-[#991B1B]">{t.demo.resetConfirmTitle}</p>
              <p className="mt-1 text-xs text-[#18181B]">{t.demo.resetConfirmBody}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[44px] flex-1 rounded bg-[#991B1B] px-3 text-sm font-medium text-white hover:bg-[#7F1D1D]"
                >
                  {t.demo.resetConfirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] flex-1 rounded border border-[#71717A] bg-white px-3 text-sm font-medium text-[#18181B]"
                >
                  {t.demo.cancel}
                </button>
              </div>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
