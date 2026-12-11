import { ROUTING } from '../../config/accessibility';
import type { WheelchairProfile } from '../../types';
import { attributePenalties, weightedPenalty } from './cost';
import type { Edge } from './graph';

/** Route accessibility score 0..100 (section 7.6). Penalties exclude penaltyScale. */
export function routeScore(path: Edge[], profile: WheelchairProfile, now: number): number {
  let weighted = 0;
  let total = 0;
  for (const e of path) {
    const pen = weightedPenalty(attributePenalties(e.segment, e.dir, profile, now));
    weighted += e.segment.lengthM * (Number.isFinite(pen) ? pen : ROUTING.scoreNormalizer);
    total += e.segment.lengthM;
  }
  if (total === 0) return 100;
  const raw = 100 - (100 * (weighted / total)) / ROUTING.scoreNormalizer;
  return Math.round(Math.min(100, Math.max(0, raw)));
}
