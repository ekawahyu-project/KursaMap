import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FRESHNESS, UNKNOWN_PENALTY } from '../../src/config/accessibility';
import { parseSeedData } from '../../src/lib/seed';
import { effectiveSegments, feasibilityStatus } from '../../src/lib/segments';
import {
  attributePenalties,
  freshnessFactor,
  hardLimitReason,
  segmentCost,
} from '../../src/lib/routing/cost';
import { computeRoutes } from '../../src/lib/routing/route';
import { applyVerification } from '../../src/lib/verification/apply';
import { MS_PER_DAY } from '../../src/lib/time';
import type { NodeData, Report, SegmentBase } from '../../src/types';

function loadSeedFromDisk() {
  const dir = resolve(process.cwd(), 'public/data');
  const read = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  return parseSeedData({
    nodes: read('nodes.json'),
    segments: read('segments.json'),
    pois: read('pois.json'),
    users: read('users.json'),
    reports: read('reports.seed.json'),
  });
}

const seed = loadSeedFromDisk();
const NOW = Date.parse('2026-12-11T12:00:00.000Z');
const poiA = seed.pois.find((p) => p.id === 'poi-a')!;
const poiB = seed.pois.find((p) => p.id === 'poi-b')!;

describe('KursaMap routing & cost (PRD 11.1 #1-#7, #12, #14, #15)', () => {
  it('1. seg-stairs-1 (hasStairs) never appears in any route', () => {
    for (const profile of ['manual', 'electric', 'assisted'] as const) {
      const res = computeRoutes({
        nodes: seed.nodes,
        segments: seed.segments,
        origin: { lat: poiA.lat, lng: poiA.lng },
        destination: { lat: poiB.lat, lng: poiB.lng },
        profile,
        now: NOW,
      });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      for (const r of res.routes) {
        expect(r.segmentIds).not.toContain('seg-stairs-1');
        for (const id of r.segmentIds) {
          const seg = seed.segments.find((s) => s.id === id)!;
          expect(seg.hasStairs).toBe(false);
        }
      }
    }
  });

  it('2. seg-steep-1 (9%) is forbidden for manual and allowed for electric', () => {
    const steep = seed.segments.find((s) => s.id === 'seg-steep-1')!;
    expect(steep.slopePct).toBe(9);
    expect(hardLimitReason(steep, 'forward', 'manual', NOW)).toBe('slope');
    expect(segmentCost(steep, 'forward', 'manual', 'most_accessible', NOW)).toBe(Infinity);
    expect(hardLimitReason(steep, 'forward', 'electric', NOW)).toBeNull();
    expect(Number.isFinite(segmentCost(steep, 'forward', 'electric', 'most_accessible', NOW))).toBe(true);
  });

  it('3. seg-narrow-1 (70 cm) is forbidden for all profiles', () => {
    const narrow = seed.segments.find((s) => s.id === 'seg-narrow-1')!;
    expect(narrow.widthCm).toBe(70);
    for (const profile of ['manual', 'electric', 'assisted'] as const) {
      expect(hardLimitReason(narrow, 'forward', profile, NOW)).toBe('width');
      expect(segmentCost(narrow, 'forward', profile, 'most_accessible', NOW)).toBe(Infinity);
    }
  });

  it('4. returns NO_ACCESSIBLE_ROUTE when all paths are blocked', () => {
    const allBlocked = seed.segments.map((s) => ({ ...s, obstacle: 'blocked' as const }));
    const res = computeRoutes({
      nodes: seed.nodes,
      segments: allBlocked,
      origin: { lat: poiA.lat, lng: poiA.lng },
      destination: { lat: poiB.lat, lng: poiB.lng },
      profile: 'manual',
      now: NOW,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('NO_ACCESSIBLE_ROUTE');
      expect(res.blockingSegmentIds.length).toBeGreaterThan(0);
    }
  });

  it('5. most_accessible can be longer than shortest path when shortest has high penalty', () => {
    const nodes: NodeData[] = [
      { id: 'A', lat: 0, lng: 0 },
      { id: 'B', lat: 0, lng: 0.001 },
      { id: 'C', lat: 0.0006, lng: 0.0005 },
    ];
    const base = {
      source: 'synthetic' as const,
      hasStairs: false,
      lastVerifiedAt: new Date(NOW - 5 * MS_PER_DAY).toISOString(),
      obstacleExpiresAt: null,
    };
    const segments: SegmentBase[] = [
      {
        ...base,
        id: 'short-bad',
        fromNode: 'A',
        toNode: 'B',
        coordinates: [
          [0, 0],
          [0.001, 0],
        ],
        lengthM: 100,
        slopePct: 7,
        widthCm: 95,
        surface: 'broken',
        obstacle: 'partial_permanent',
      },
      {
        ...base,
        id: 'long-good-1',
        fromNode: 'A',
        toNode: 'C',
        coordinates: [
          [0, 0],
          [0.0005, 0.0006],
        ],
        lengthM: 85,
        slopePct: 1,
        widthCm: 150,
        surface: 'smooth',
        obstacle: 'none',
      },
      {
        ...base,
        id: 'long-good-2',
        fromNode: 'C',
        toNode: 'B',
        coordinates: [
          [0.0005, 0.0006],
          [0.001, 0],
        ],
        lengthM: 85,
        slopePct: 1,
        widthCm: 150,
        surface: 'smooth',
        obstacle: 'none',
      },
    ];
    const res = computeRoutes({
      nodes,
      segments,
      origin: { lat: 0, lng: 0 },
      destination: { lat: 0, lng: 0.001 },
      profile: 'manual',
      now: NOW,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const best = res.routes[0]!;
      expect(best.id).toBe('most_accessible');
      expect(best.segmentIds).toEqual(['long-good-1', 'long-good-2']);
      expect(best.distanceM).toBeGreaterThan(100);
    }
  });

  it('6. null slope/width uses UNKNOWN_PENALTY and seg-unknown-1 has status unknown', () => {
    const unk = seed.segments.find((s) => s.id === 'seg-unknown-1')!;
    const p = attributePenalties(unk, 'forward', 'manual', NOW);
    expect(p.slope).toBe(UNKNOWN_PENALTY.slope);
    expect(p.width).toBe(UNKNOWN_PENALTY.width);
    expect(feasibilityStatus(unk, 'manual', NOW)).toBe('unknown');
  });

  it('7. downhill uses downhillFactor and avoids hard slope limit, uphill triggers hard limit', () => {
    const steep = seed.segments.find((s) => s.id === 'seg-steep-1')!;
    // forward is +9% (uphill) -> forbidden for manual
    expect(hardLimitReason(steep, 'forward', 'manual', NOW)).toBe('slope');
    // backward is -9% (downhill) -> effective s = 4.5% (between 3 and 5) -> allowed with penalty 0.5
    expect(hardLimitReason(steep, 'backward', 'manual', NOW)).toBeNull();
    const downPen = attributePenalties(steep, 'backward', 'manual', NOW);
    expect(downPen.slope).toBe(0.5);
  });

  it('12. verifying a blocked report on seg-demo-1 reroutes A->B to R2 without seg-demo-1', () => {
    const before = computeRoutes({
      nodes: seed.nodes,
      segments: seed.segments,
      origin: { lat: poiA.lat, lng: poiA.lng },
      destination: { lat: poiB.lat, lng: poiB.lng },
      profile: 'manual',
      now: NOW,
    });
    expect(before.ok).toBe(true);
    if (!before.ok) return;
    expect(before.routes[0]!.segmentIds).toContain('seg-demo-1');

    const report: Report = {
      id: 'rep-block-demo',
      segmentId: 'seg-demo-1',
      authorId: 'me',
      obstacle: 'blocked',
      photoCount: 0,
      photoNames: [],
      isTemporary: false,
      status: 'pending',
      createdAt: new Date(NOW).toISOString(),
    };
    const bases = new Map(seed.segments.map((s) => [s.id, s]));
    const next = applyVerification(
      { overrides: {}, reports: [report], audit: [], reputation: { me: 0 }, dataVersion: 0 },
      report.id,
      bases,
      NOW,
    );
    const updatedSegments = effectiveSegments(seed.segments, next.overrides);
    const after = computeRoutes({
      nodes: seed.nodes,
      segments: updatedSegments,
      origin: { lat: poiA.lat, lng: poiA.lng },
      destination: { lat: poiB.lat, lng: poiB.lng },
      profile: 'manual',
      now: NOW,
    });
    expect(after.ok).toBe(true);
    if (!after.ok) return;
    expect(after.routes[0]!.segmentIds).not.toContain('seg-demo-1');
    expect(after.routes[0]!.distanceM).toBeGreaterThan(before.routes[0]!.distanceM);
  });

  it('14. route accessibility score is always within [0, 100]', () => {
    const res = computeRoutes({
      nodes: seed.nodes,
      segments: seed.segments,
      origin: { lat: poiA.lat, lng: poiA.lng },
      destination: { lat: poiB.lat, lng: poiB.lng },
      profile: 'manual',
      now: NOW,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      for (const r of res.routes) {
        expect(r.accessibilityScore).toBeGreaterThanOrEqual(0);
        expect(r.accessibilityScore).toBeLessThanOrEqual(100);
      }
    }
  });

  it('15. freshnessFactor handles null, <=90 days, and >90 days', () => {
    expect(freshnessFactor(null, NOW)).toBe(FRESHNESS.unverifiedFactor);
    expect(freshnessFactor(new Date(NOW - 30 * MS_PER_DAY).toISOString(), NOW)).toBe(FRESHNESS.freshFactor);
    expect(freshnessFactor(new Date(NOW - 91 * MS_PER_DAY).toISOString(), NOW)).toBe(FRESHNESS.staleFactor);
  });
});
