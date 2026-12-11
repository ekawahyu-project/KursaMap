import { describe, expect, it } from 'vitest';
import { evaluateReport } from '../../src/lib/verification/evaluate';
import { isDuplicateReport } from '../../src/lib/verification/duplicate';
import { applyVerification, processExpiry } from '../../src/lib/verification/apply';
import { applyOverrides } from '../../src/lib/segments';
import { MS_PER_DAY, MS_PER_HOUR } from '../../src/lib/time';
import type { Report, SegmentBase, Vote } from '../../src/types';

const NOW = Date.parse('2026-12-11T12:00:00.000Z');

const sampleReport = (overrides: Partial<Report> = {}): Report => ({
  id: 'rep-1',
  segmentId: 'seg-demo-1',
  authorId: 'me',
  obstacle: 'blocked',
  photoCount: 0,
  photoNames: [],
  isTemporary: false,
  status: 'pending',
  createdAt: new Date(NOW).toISOString(),
  ...overrides,
});

const vote = (userId: string, kind: 'agree' | 'disagree', offsetSec = 0): Vote => ({
  id: `v-${userId}-${offsetSec}`,
  reportId: 'rep-1',
  userId,
  vote: kind,
  createdAt: new Date(NOW + offsetSec * 1000).toISOString(),
});

describe('KursaMap verification (PRD 11.1 #8-#11, #13)', () => {
  it('8. verified after 2 independent agrees; ignores self-vote and duplicate voter', () => {
    const r = sampleReport();
    // Self-vote + one user voting twice should NOT verify
    expect(
      evaluateReport({
        report: r,
        votes: [vote('me', 'agree', 1), vote('u2', 'agree', 2), vote('u2', 'agree', 3)],
        authorReputation: 0,
      }),
    ).toBe('pending');

    // Two distinct non-author agrees -> verified
    expect(
      evaluateReport({
        report: r,
        votes: [vote('u2', 'agree', 1), vote('u3', 'agree', 2)],
        authorReputation: 0,
      }),
    ).toBe('verified');
  });

  it('9. trusted author (rep >= 10) + photo + 0 disagree -> verified', () => {
    const r = sampleReport({ authorId: 'u1', photoCount: 1, photoNames: ['ramp.jpg'] });
    expect(evaluateReport({ report: r, votes: [], authorReputation: 12 })).toBe('verified');
    // With a disagree vote, trusted fast-track does not apply
    expect(evaluateReport({ report: r, votes: [vote('u2', 'disagree', 1)], authorReputation: 12 })).toBe(
      'pending',
    );
  });

  it('10. 2 disagrees and disagree > agree -> rejected', () => {
    const r = sampleReport();
    expect(
      evaluateReport({
        report: r,
        votes: [vote('u2', 'disagree', 1), vote('u3', 'disagree', 2)],
        authorReputation: 0,
      }),
    ).toBe('rejected');
  });

  it('11. duplicate report within 48 hours (simulated time) is rejected', () => {
    const existing = [sampleReport({ createdAt: new Date(NOW - 20 * MS_PER_HOUR).toISOString() })];
    expect(isDuplicateReport(existing, { authorId: 'me', segmentId: 'seg-demo-1' }, NOW)).toBe(true);
    // After 49 hours it is allowed again
    expect(
      isDuplicateReport(existing, { authorId: 'me', segmentId: 'seg-demo-1' }, NOW + 29 * MS_PER_HOUR),
    ).toBe(false);
  });

  it('13. temporary obstacle reverts to base after simulated time passes expiresAt', () => {
    const baseSeg: SegmentBase = {
      id: 'seg-demo-1',
      fromNode: 'n-0-2',
      toNode: 'n-0-3',
      coordinates: [
        [0, 0],
        [0.001, 0],
      ],
      lengthM: 80,
      slopePct: 1,
      widthCm: 150,
      surface: 'smooth',
      obstacle: 'none',
      hasStairs: false,
      source: 'synthetic',
      lastVerifiedAt: new Date(NOW - 2 * MS_PER_DAY).toISOString(),
      obstacleExpiresAt: null,
    };
    const r = sampleReport({
      obstacle: 'partial_temporary',
      isTemporary: true,
      expiresAt: new Date(NOW + 7 * MS_PER_DAY).toISOString(),
    });
    const bases = new Map([[baseSeg.id, baseSeg]]);
    const verified = applyVerification(
      { overrides: {}, reports: [r], audit: [], reputation: { me: 0 }, dataVersion: 0 },
      r.id,
      bases,
      NOW,
    );
    expect(applyOverrides(baseSeg, verified.overrides[baseSeg.id]).obstacle).toBe('partial_temporary');

    const afterExpiry = processExpiry(verified, NOW + 8 * MS_PER_DAY);
    expect(afterExpiry.reports[0]!.status).toBe('expired');
    expect(applyOverrides(baseSeg, afterExpiry.overrides[baseSeg.id]).obstacle).toBe('none');
  });
});
