import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActiveRoute,
  AuditEntry,
  Obstacle,
  Report,
  Role,
  SeedData,
  SegmentBase,
  SegmentOverride,
  Surface,
  Vote,
  WheelchairProfile,
} from '../types';
import { addDays, simNow, toIso } from '../lib/time';
import { applyRejection, applyVerification, processExpiry } from '../lib/verification/apply';
import { isDuplicateReport, validateReportDraft, type ReportInputError } from '../lib/verification/duplicate';
import { evaluateReport, voteError, type VoteError } from '../lib/verification/evaluate';

export interface SubmitReportInput {
  segmentId: string;
  slopePct?: number;
  widthCm?: number;
  surface?: Surface;
  obstacle?: Obstacle;
  note?: string;
  photoCount: number;
  photoNames: string[];
  isTemporary: boolean;
  expiresAt?: string;
}

export type SubmitReportResult =
  | { ok: true; report: Report }
  | { ok: false; error: ReportInputError | 'DUPLICATE_REPORT' };

export type CastVoteResult =
  | { ok: true; status: Report['status'] }
  | { ok: false; error: VoteError | 'NOT_FOUND' };

export interface AppState {
  initialized: boolean;
  role: Role;
  currentUserId: string;
  profile: WheelchairProfile;
  reputation: Record<string, number>;
  overrides: Record<string, SegmentOverride>;
  reports: Report[];
  votes: Vote[];
  audit: AuditEntry[];
  timeOffsetMs: number;
  dataVersion: number;
  activeRoute: ActiveRoute | null;

  hydrateFromSeed: (seed: SeedData) => void;
  switchRole: (role: Role) => void;
  switchUser: (userId: string) => void;
  setProfile: (profile: WheelchairProfile) => void;
  setActiveRoute: (route: ActiveRoute | null) => void;
  submitReport: (input: SubmitReportInput, bases: Map<string, SegmentBase>) => SubmitReportResult;
  castVote: (
    reportId: string,
    vote: 'agree' | 'disagree',
    bases: Map<string, SegmentBase>,
    voterId?: string,
  ) => CastVoteResult;
  moderate: (
    reportId: string,
    decision: 'verified' | 'rejected',
    bases: Map<string, SegmentBase>,
    reviewNote?: string,
  ) => void;
  advanceTime: (days: number) => void;
  resetDemo: (seed: SeedData) => void;
}

function initialReputation(seed: SeedData): Record<string, number> {
  return Object.fromEntries(seed.users.map((u) => [u.id, u.reputation]));
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      initialized: false,
      role: 'user',
      currentUserId: 'me',
      profile: 'manual',
      reputation: {},
      overrides: {},
      reports: [],
      votes: [],
      audit: [],
      timeOffsetMs: 0,
      dataVersion: 0,
      activeRoute: null,

      hydrateFromSeed: (seed) => {
        const state = get();
        if (!state.initialized) {
          set({
            initialized: true,
            reputation: initialReputation(seed),
            reports: seed.reports,
          });
          return;
        }
        // Ensure any expiry that passed while away is applied.
        const now = simNow(state.timeOffsetMs);
        const next = processExpiry(
          {
            overrides: state.overrides,
            reports: state.reports,
            audit: state.audit,
            reputation: state.reputation,
            dataVersion: state.dataVersion,
          },
          now,
        );
        if (next.dataVersion !== state.dataVersion) {
          set(next);
        }
      },

      switchRole: (role) => set({ role }),

      switchUser: (userId) => set({ currentUserId: userId }),

      setProfile: (profile) => set({ profile }),

      setActiveRoute: (activeRoute) => set({ activeRoute }),

      submitReport: (input, bases) => {
        const state = get();
        const err = validateReportDraft(input);
        if (err) return { ok: false, error: err };

        const now = simNow(state.timeOffsetMs);
        if (isDuplicateReport(state.reports, { authorId: state.currentUserId, segmentId: input.segmentId }, now)) {
          return { ok: false, error: 'DUPLICATE_REPORT' };
        }

        const report: Report = {
          id: `rep-${now}-${Math.random().toString(36).slice(2, 6)}`,
          segmentId: input.segmentId,
          authorId: state.currentUserId,
          slopePct: input.slopePct,
          widthCm: input.widthCm,
          surface: input.surface,
          obstacle: input.obstacle,
          note: input.note?.trim() || undefined,
          photoCount: input.photoCount,
          photoNames: input.photoNames,
          isTemporary: input.isTemporary,
          expiresAt: input.isTemporary && input.expiresAt ? input.expiresAt : undefined,
          status: 'pending',
          createdAt: toIso(now),
        };

        const reportsWithNew = [report, ...state.reports];
        const authorRep = state.reputation[report.authorId] ?? 0;
        const outcome = evaluateReport({ report, votes: state.votes, authorReputation: authorRep });

        if (outcome === 'verified') {
          const applied = applyVerification(
            {
              overrides: state.overrides,
              reports: reportsWithNew,
              audit: state.audit,
              reputation: state.reputation,
              dataVersion: state.dataVersion,
            },
            report.id,
            bases,
            now,
          );
          set(applied);
          const updated = applied.reports.find((r) => r.id === report.id) ?? report;
          return { ok: true, report: updated };
        }

        set({ reports: reportsWithNew });
        return { ok: true, report };
      },

      castVote: (reportId, vote, bases, voterId) => {
        const state = get();
        const userId = voterId ?? state.currentUserId;
        const report = state.reports.find((r) => r.id === reportId);
        if (!report) return { ok: false, error: 'NOT_FOUND' };

        const err = voteError(report, state.votes, userId);
        if (err) return { ok: false, error: err };

        const now = simNow(state.timeOffsetMs);
        const newVote: Vote = {
          id: `vote-${now}-${Math.random().toString(36).slice(2, 6)}`,
          reportId,
          userId,
          vote,
          createdAt: toIso(now),
        };
        const votes = [...state.votes, newVote];
        const authorRep = state.reputation[report.authorId] ?? 0;
        const outcome = evaluateReport({ report, votes, authorReputation: authorRep });

        if (outcome === 'verified') {
          const applied = applyVerification(
            {
              overrides: state.overrides,
              reports: state.reports,
              audit: state.audit,
              reputation: state.reputation,
              dataVersion: state.dataVersion,
            },
            reportId,
            bases,
            now,
          );
          set({ ...applied, votes });
          return { ok: true, status: 'verified' };
        }

        if (outcome === 'rejected') {
          const applied = applyRejection(
            {
              overrides: state.overrides,
              reports: state.reports,
              audit: state.audit,
              reputation: state.reputation,
              dataVersion: state.dataVersion,
            },
            reportId,
            now,
          );
          set({ ...applied, votes });
          return { ok: true, status: 'rejected' };
        }

        set({ votes });
        return { ok: true, status: 'pending' };
      },

      moderate: (reportId, decision, bases, reviewNote) => {
        const state = get();
        const now = simNow(state.timeOffsetMs);
        const baseState = {
          overrides: state.overrides,
          reports: state.reports,
          audit: state.audit,
          reputation: state.reputation,
          dataVersion: state.dataVersion,
        };
        const next =
          decision === 'verified'
            ? applyVerification(baseState, reportId, bases, now, reviewNote?.trim() || undefined)
            : applyRejection(baseState, reportId, now, reviewNote?.trim() || undefined);
        set(next);
      },

      advanceTime: (days) => {
        const state = get();
        const nextOffset = state.timeOffsetMs + (addDays(0, days));
        const now = simNow(nextOffset);
        const expired = processExpiry(
          {
            overrides: state.overrides,
            reports: state.reports,
            audit: state.audit,
            reputation: state.reputation,
            dataVersion: state.dataVersion,
          },
          now,
        );
        // Always bump dataVersion so freshnessFactor and obstacle expiry trigger route recalculation.
        set({
          ...expired,
          timeOffsetMs: nextOffset,
          dataVersion: expired.dataVersion === state.dataVersion ? state.dataVersion + 1 : expired.dataVersion,
        });
      },

      resetDemo: (seed) => {
        set({
          initialized: true,
          role: 'user',
          currentUserId: 'me',
          profile: 'manual',
          reputation: initialReputation(seed),
          overrides: {},
          reports: seed.reports,
          votes: [],
          audit: [],
          timeOffsetMs: 0,
          dataVersion: 0,
          activeRoute: null,
        });
      },
    }),
    {
      name: 'kursamap-v1',
      partialize: (state) => ({
        initialized: state.initialized,
        role: state.role,
        currentUserId: state.currentUserId,
        profile: state.profile,
        reputation: state.reputation,
        overrides: state.overrides,
        reports: state.reports,
        votes: state.votes,
        audit: state.audit,
        timeOffsetMs: state.timeOffsetMs,
        dataVersion: state.dataVersion,
        activeRoute: state.activeRoute,
      }),
    },
  ),
);
