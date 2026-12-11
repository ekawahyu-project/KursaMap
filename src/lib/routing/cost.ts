import {
  FRESHNESS,
  OBSTACLE_PENALTY,
  ROUTING,
  SLOPE_FLAT_MAX_PCT,
  SLOPE_GENTLE_PENALTY,
  SLOPE_STEEP_BASE_PENALTY,
  SLOPE_STEEP_RANGE_PENALTY,
  SURFACE_PENALTY,
  UNKNOWN_PENALTY,
  WEIGHTS,
  WHEELCHAIR_PROFILES,
  WIDTH_NARROW_PENALTY,
  ALTERNATIVES,
} from '../../config/accessibility';
import type { AlternativeId, SegmentBase, WheelchairProfile } from '../../types';
import { MS_PER_DAY } from '../time';

export type Direction = 'forward' | 'backward';

export type HardLimitReason = 'stairs' | 'blocked' | 'slope' | 'width';

export interface AttributePenalties {
  slope: number;
  width: number;
  surface: number;
  obstacle: number;
}

/** Signed slope in travel direction. Positive = uphill. */
export function directionalSlope(seg: SegmentBase, dir: Direction): number | null {
  if (seg.slopePct === null) return null;
  return dir === 'forward' ? seg.slopePct : -seg.slopePct;
}

export function isObstacleActive(seg: SegmentBase, now: number): boolean {
  if (seg.obstacle === 'none') return false;
  if (seg.obstacleExpiresAt === null) return true;
  return Date.parse(seg.obstacleExpiresAt) >= now;
}

export function activeObstacle(seg: SegmentBase, now: number): SegmentBase['obstacle'] {
  return isObstacleActive(seg, now) ? seg.obstacle : 'none';
}

export function hardLimitReason(
  seg: SegmentBase,
  dir: Direction,
  profile: WheelchairProfile,
  now: number,
): HardLimitReason | null {
  const p = WHEELCHAIR_PROFILES[profile];
  const obstacle = activeObstacle(seg, now);
  if (seg.hasStairs || obstacle === 'stairs') return 'stairs';
  if (obstacle === 'blocked') return 'blocked';
  const s = directionalSlope(seg, dir);
  if (s !== null && s > 0 && Math.abs(s) > p.slopeHardPct) return 'slope';
  if (seg.widthCm !== null && seg.widthCm < p.minWidthCm) return 'width';
  return null;
}

/** Slope penalty from a signed directional slope (downhill is softened). */
export function slopePenalty(signedSlope: number | null, profile: WheelchairProfile): number {
  if (signedSlope === null) return UNKNOWN_PENALTY.slope;
  const p = WHEELCHAIR_PROFILES[profile];
  const s = signedSlope < 0 ? Math.abs(signedSlope) * ROUTING.downhillFactor : signedSlope;
  if (s <= SLOPE_FLAT_MAX_PCT) return 0;
  if (s <= p.slopeSoftPct) return SLOPE_GENTLE_PENALTY;
  if (s <= p.slopeHardPct) {
    return (
      SLOPE_STEEP_BASE_PENALTY +
      (SLOPE_STEEP_RANGE_PENALTY * (s - p.slopeSoftPct)) / (p.slopeHardPct - p.slopeSoftPct)
    );
  }
  // Beyond the hard limit: only reachable for downhill-adjusted values above hard,
  // or when called outside routing. Treated as impassable.
  return Infinity;
}

export function widthPenalty(widthCm: number | null, profile: WheelchairProfile): number {
  if (widthCm === null) return UNKNOWN_PENALTY.width;
  const p = WHEELCHAIR_PROFILES[profile];
  if (widthCm >= p.preferredWidthCm) return 0;
  if (widthCm >= p.minWidthCm) return WIDTH_NARROW_PENALTY;
  return Infinity;
}

export function surfacePenalty(seg: SegmentBase): number {
  return SURFACE_PENALTY[seg.surface];
}

export function obstaclePenalty(seg: SegmentBase, now: number): number {
  const o = activeObstacle(seg, now);
  if (o === 'blocked' || o === 'stairs') return Infinity;
  return OBSTACLE_PENALTY[o];
}

export function attributePenalties(
  seg: SegmentBase,
  dir: Direction,
  profile: WheelchairProfile,
  now: number,
): AttributePenalties {
  return {
    slope: slopePenalty(directionalSlope(seg, dir), profile),
    width: widthPenalty(seg.widthCm, profile),
    surface: surfacePenalty(seg),
    obstacle: obstaclePenalty(seg, now),
  };
}

export function weightedPenalty(p: AttributePenalties): number {
  return (
    WEIGHTS.slope * p.slope +
    WEIGHTS.width * p.width +
    WEIGHTS.surface * p.surface +
    WEIGHTS.obstacle * p.obstacle
  );
}

export function freshnessFactor(lastVerifiedAt: string | null, now: number): number {
  if (lastVerifiedAt === null) return FRESHNESS.unverifiedFactor;
  const ageDays = (now - Date.parse(lastVerifiedAt)) / MS_PER_DAY;
  return ageDays <= FRESHNESS.freshDays ? FRESHNESS.freshFactor : FRESHNESS.staleFactor;
}

/** Travel cost of a segment in one direction. Infinity when a hard limit is violated. */
export function segmentCost(
  seg: SegmentBase,
  dir: Direction,
  profile: WheelchairProfile,
  alternative: AlternativeId,
  now: number,
): number {
  if (hardLimitReason(seg, dir, profile, now) !== null) return Infinity;
  const scale = ALTERNATIVES[alternative].penaltyScale;
  const pen = weightedPenalty(attributePenalties(seg, dir, profile, now));
  return seg.lengthM * (1 + scale * pen) * freshnessFactor(seg.lastVerifiedAt, now);
}
