import { VERIFICATION } from '../../config/accessibility';
import type { Report, Vote } from '../../types';

export type VerificationOutcome = 'verified' | 'rejected' | 'pending';

export function countVotes(report: Report, votes: Vote[]): { agree: number; disagree: number } {
  const counted = new Set<string>();
  let agree = 0;
  let disagree = 0;
  const ordered = votes
    .filter((v) => v.reportId === report.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const v of ordered) {
    if (v.userId === report.authorId || counted.has(v.userId)) continue;
    counted.add(v.userId);
    if (v.vote === 'agree') agree++;
    else disagree++;
  }
  return { agree, disagree };
}

export function evaluateReport(input: {
  report: Report;
  votes: Vote[];
  authorReputation: number;
}): VerificationOutcome {
  const { report, votes, authorReputation } = input;
  const { agree, disagree } = countVotes(report, votes);
  const need = VERIFICATION.confirmationsRequired;
  if (agree >= need && agree > disagree) return 'verified';
  if (authorReputation >= VERIFICATION.trustedReputation && report.photoCount >= 1 && disagree === 0) {
    return 'verified';
  }
  if (disagree >= need && disagree > agree) return 'rejected';
  return 'pending';
}

export type VoteError = 'OWN_REPORT' | 'ALREADY_VOTED' | 'NOT_PENDING';

export function voteError(report: Report, votes: Vote[], userId: string): VoteError | null {
  if (report.status !== 'pending') return 'NOT_PENDING';
  if (report.authorId === userId) return 'OWN_REPORT';
  if (votes.some((v) => v.reportId === report.id && v.userId === userId)) return 'ALREADY_VOTED';
  return null;
}
