import { ALTERNATIVES, DIFFICULT_PENALTY_THRESHOLD, MAX_BLOCKING_SEGMENTS, ROUTING } from '../../config/accessibility';
import { t } from '../../i18n/id';
import type {
  AlternativeId,
  DifficultPoint,
  LatLng,
  NodeData,
  RouteResult,
  RoutingOutcome,
  SegmentBase,
  WheelchairProfile,
} from '../../types';
import { haversineM, polylineMidpoint } from '../geo';
import { astar } from './astar';
import {
  activeObstacle,
  attributePenalties,
  directionalSlope,
  hardLimitReason,
  segmentCost,
} from './cost';
import { buildGraph, type Edge, type Graph } from './graph';
import { routeScore } from './score';

export interface RouteRequest {
  nodes: NodeData[];
  segments: SegmentBase[]; // effective segments
  origin: LatLng;
  destination: LatLng;
  profile: WheelchairProfile;
  now: number;
  graph?: Graph; // optional memoized graph built from the same segments
}

export function snapToNode(nodes: NodeData[], point: LatLng): { node: NodeData; distanceM: number } | null {
  let best: { node: NodeData; distanceM: number } | null = null;
  for (const n of nodes) {
    const d = haversineM(n, point);
    if (!best || d < best.distanceM) best = { node: n, distanceM: d };
  }
  return best;
}

function orientedCoords(e: Edge): [number, number][] {
  const c = e.segment.coordinates;
  return e.dir === 'forward' ? c : [...c].reverse();
}

function difficultReason(e: Edge, profile: WheelchairProfile, now: number): string | null {
  const p = attributePenalties(e.segment, e.dir, profile, now);
  const len = Math.round(e.segment.lengthM);
  const parts: string[] = [];
  if (p.slope >= DIFFICULT_PENALTY_THRESHOLD) {
    const s = directionalSlope(e.segment, e.dir);
    if (s === null) parts.push(t.reasons.slopeUnknown(len));
    else if (s >= 0) parts.push(t.reasons.uphill(Math.abs(s), len));
    else parts.push(t.reasons.downhill(Math.abs(s), len));
  }
  if (p.width >= DIFFICULT_PENALTY_THRESHOLD) parts.push(t.reasons.narrow(e.segment.widthCm, len));
  if (p.surface >= DIFFICULT_PENALTY_THRESHOLD) {
    parts.push(t.reasons.surface(t.surface[e.segment.surface], len));
  }
  if (p.obstacle >= DIFFICULT_PENALTY_THRESHOLD) {
    parts.push(t.reasons.obstacle(t.obstacle[activeObstacle(e.segment, now)]));
  }
  return parts.length > 0 ? parts.join('; ') : null;
}

function toRouteResult(
  id: AlternativeId,
  path: Edge[],
  profile: WheelchairProfile,
  now: number,
): RouteResult {
  const coordinates: [number, number][] = [];
  for (const e of path) {
    const c = orientedCoords(e);
    coordinates.push(...(coordinates.length === 0 ? c : c.slice(1)));
  }
  const distanceM = path.reduce((sum, e) => sum + e.segment.lengthM, 0);
  const difficultPoints: DifficultPoint[] = [];
  for (const e of path) {
    const reason = difficultReason(e, profile, now);
    if (reason) {
      const mid = polylineMidpoint(e.segment.coordinates);
      difficultPoints.push({ segmentId: e.segment.id, reason, lat: mid.lat, lng: mid.lng });
    }
  }
  const metersPerMinute = (ROUTING.walkSpeedKmh * 1000) / 60;
  return {
    id,
    label: ALTERNATIVES[id].label,
    coordinates,
    distanceM,
    estimatedMinutes: Math.max(1, Math.round(distanceM / metersPerMinute)),
    accessibilityScore: routeScore(path, profile, now),
    difficultPoints,
    unverifiedSegmentCount: path.filter((e) => e.segment.lastVerifiedAt === null).length,
    segmentIds: path.map((e) => e.segment.id),
  };
}

export const ALTERNATIVE_ORDER: AlternativeId[] = ['most_accessible', 'balanced', 'fastest_feasible'];

/** Computes up to three accessible alternatives. Never returns a route that violates a hard limit. */
export function computeRoutes(req: RouteRequest): RoutingOutcome {
  const { nodes, segments, profile, now } = req;
  const o = snapToNode(nodes, req.origin);
  if (!o || o.distanceM > ROUTING.snapMaxMeters) {
    return { ok: false, error: 'ORIGIN_OUT_OF_AREA', blockingSegmentIds: [] };
  }
  const d = snapToNode(nodes, req.destination);
  if (!d || d.distanceM > ROUTING.snapMaxMeters) {
    return { ok: false, error: 'DESTINATION_OUT_OF_AREA', blockingSegmentIds: [] };
  }
  if (o.node.id === d.node.id) return { ok: false, error: 'SAME_POINT', blockingSegmentIds: [] };

  const graph = req.graph ?? buildGraph(nodes, segments);
  const routes: RouteResult[] = [];
  const seen = new Set<string>();
  for (const alt of ALTERNATIVE_ORDER) {
    const path = astar(graph, o.node.id, d.node.id, (e) => segmentCost(e.segment, e.dir, profile, alt, now));
    if (!path) continue;
    const key = path.map((e) => e.segment.id).join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    routes.push(toRouteResult(alt, path, profile, now));
  }

  if (routes.length > 0) return { ok: true, routes };

  // No feasible route: find which forbidden segments would connect origin and destination.
  const relaxed = astar(graph, o.node.id, d.node.id, (e) => e.segment.lengthM);
  const blockingSegmentIds = (relaxed ?? [])
    .filter((e) => hardLimitReason(e.segment, e.dir, profile, now) !== null)
    .map((e) => e.segment.id)
    .slice(0, MAX_BLOCKING_SEGMENTS);
  return { ok: false, error: 'NO_ACCESSIBLE_ROUTE', blockingSegmentIds };
}
