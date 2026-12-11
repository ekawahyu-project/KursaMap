import { VERIFICATION } from '../../config/accessibility';
import type { AuditEntry, Report, SegmentBase, SegmentOverride } from '../../types';
import { applyOverrides } from '../segments';
import { addDays, toIso } from '../time';

export interface VerificationState {
  overrides: Record<string, SegmentOverride>;
  reports: Report[];
  audit: AuditEntry[];
  reputation: Record<string, number>;
  dataVersion: number;
}

const ATTRS = ['slopePct', 'widthCm', 'surface', 'obstacle'] as const;

/** Atomic transition of a report to `verified` (section 7.7). Returns a new state. */
export function applyVerification(
  state: VerificationState,
  reportId: string,
  bases: Map<string, SegmentBase>,
  now: number,
  reviewNote?: string,
): VerificationState {
  const report = state.reports.find((r) => r.id === reportId);
  const base = report && bases.get(report.segmentId);
  if (!report || !base || report.status !== 'pending') return state;

  const current = applyOverrides(base, state.overrides[base.id]);
  const patch: SegmentOverride = {};
  for (const key of ATTRS) {
    const value = report[key];
    if (value !== undefined) (patch as Record<string, unknown>)[key] = value;
  }
  let expiresAt = report.expiresAt;
  if (report.isTemporary) {
    expiresAt = expiresAt ?? toIso(addDays(now, VERIFICATION.tempReportDefaultTtlDays));
    patch.obstacleExpiresAt = expiresAt;
  } else if (report.obstacle !== undefined) {
    patch.obstacleExpiresAt = null;
  }
  patch.lastVerifiedAt = toIso(now);

  const changed: AuditEntry['changed'] = {};
  for (const [k, to] of Object.entries(patch)) {
    const from = (current as unknown as Record<string, unknown>)[k];
    if (from !== to) changed[k] = { from, to };
  }

  const audit: AuditEntry = {
    id: `audit-${report.id}`,
    segmentId: base.id,
    reportId: report.id,
    changed,
    at: toIso(now),
  };

  return {
    overrides: { ...state.overrides, [base.id]: { ...state.overrides[base.id], ...patch } },
    reports: state.reports.map((r) =>
      r.id === report.id
        ? { ...r, status: 'verified', resolvedAt: toIso(now), expiresAt, reviewNote: reviewNote ?? r.reviewNote }
        : r,
    ),
    audit: [...state.audit, audit],
    reputation: {
      ...state.reputation,
      [report.authorId]: (state.reputation[report.authorId] ?? 0) + VERIFICATION.reputationOnVerified,
    },
    dataVersion: state.dataVersion + 1,
  };
}

export function applyRejection(
  state: VerificationState,
  reportId: string,
  now: number,
  reviewNote?: string,
): VerificationState {
  const report = state.reports.find((r) => r.id === reportId);
  if (!report || report.status !== 'pending') return state;
  return {
    ...state,
    reports: state.reports.map((r) =>
      r.id === reportId
        ? { ...r, status: 'rejected', resolvedAt: toIso(now), reviewNote: reviewNote ?? r.reviewNote }
        : r,
    ),
    reputation: {
      ...state.reputation,
      [report.authorId]: Math.max(
        0,
        (state.reputation[report.authorId] ?? 0) + VERIFICATION.reputationOnRejected,
      ),
    },
  };
}

/**
 * Marks verified temporary reports whose expiry has passed as `expired`, and restores the
 * segment obstacle to its base value unless another active verified report still sets it.
 */
export function processExpiry(state: VerificationState, now: number): VerificationState {
  const expiring = state.reports.filter(
    (r) => r.status === 'verified' && r.isTemporary && r.expiresAt && Date.parse(r.expiresAt) < now,
  );
  if (expiring.length === 0) return state;

  const expiredIds = new Set(expiring.map((r) => r.id));
  const reports = state.reports.map((r) => (expiredIds.has(r.id) ? { ...r, status: 'expired' as const } : r));
  const overrides = { ...state.overrides };

  for (const segmentId of new Set(expiring.map((r) => r.segmentId))) {
    const stillActive = reports
      .filter((r) => r.segmentId === segmentId && r.status === 'verified' && r.obstacle !== undefined)
      .sort((a, b) => (b.resolvedAt ?? '').localeCompare(a.resolvedAt ?? ''))[0];
    const next: SegmentOverride = { ...overrides[segmentId] };
    if (stillActive) {
      next.obstacle = stillActive.obstacle;
      next.obstacleExpiresAt = stillActive.isTemporary ? (stillActive.expiresAt ?? null) : null;
    } else {
      delete next.obstacle;
      delete next.obstacleExpiresAt;
    }
    overrides[segmentId] = next;
  }

  return { ...state, reports, overrides, dataVersion: state.dataVersion + 1 };
}
