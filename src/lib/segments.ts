import { DIFFICULT_PENALTY_THRESHOLD, FRESHNESS } from '../config/accessibility';
import type { Feasibility, SegmentBase, SegmentOverride, WheelchairProfile } from '../types';
import { attributePenalties, hardLimitReason, type Direction } from './routing/cost';
import { MS_PER_DAY } from './time';

/** Effective segment = seed base + verified override. The base is never mutated. */
export function applyOverrides(base: SegmentBase, override?: SegmentOverride): SegmentBase {
  if (!override) return base;
  return { ...base, ...override, id: base.id, fromNode: base.fromNode, toNode: base.toNode, source: 'synthetic' };
}

export function effectiveSegments(
  bases: SegmentBase[],
  overrides: Record<string, SegmentOverride>,
): SegmentBase[] {
  return bases.map((b) => applyOverrides(b, overrides[b.id]));
}

const DIRECTIONS: Direction[] = ['forward', 'backward'];

export function feasibilityStatus(
  seg: SegmentBase,
  profile: WheelchairProfile,
  now: number,
): Feasibility {
  if (DIRECTIONS.some((d) => hardLimitReason(seg, d, profile, now) !== null)) return 'impassable';
  if (seg.slopePct === null && seg.widthCm === null) return 'unknown';
  const worst = DIRECTIONS.map((d) => attributePenalties(seg, d, profile, now)).some(
    (p) =>
      p.slope >= DIFFICULT_PENALTY_THRESHOLD ||
      p.width >= DIFFICULT_PENALTY_THRESHOLD ||
      p.surface >= DIFFICULT_PENALTY_THRESHOLD ||
      p.obstacle >= DIFFICULT_PENALTY_THRESHOLD,
  );
  return worst ? 'difficult' : 'ok';
}

export type Freshness = 'fresh' | 'stale' | 'unverified';

export function freshnessState(seg: SegmentBase, now: number): Freshness {
  if (seg.lastVerifiedAt === null) return 'unverified';
  const ageDays = (now - Date.parse(seg.lastVerifiedAt)) / MS_PER_DAY;
  return ageDays <= FRESHNESS.freshDays ? 'fresh' : 'stale';
}
