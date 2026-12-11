/**
 * Deterministic synthetic seed generator for the KursaMap test area.
 * Usage: pnpm seed            (reference date = today, UTC midnight)
 *        SEED_DATE=2026-12-11 pnpm seed
 * All coordinates are meter offsets from AREA.center, so changing the center and
 * re-running this script moves the whole test area. Every record is synthetic.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREA } from '../src/config/area';
import { offsetToLatLng, polylineLengthM } from '../src/lib/geo';
import type { DemoUser, NodeData, Obstacle, Poi, Report, SegmentBase, Surface } from '../src/types';

const DAY = 86_400_000;
const RNG_SEED = 20_251_211;
const COLS = 6;
const ROWS = 5;
const SPACING_X_M = 88;
const SPACING_Y_M = 76;

const refDate = process.env.SEED_DATE
  ? Date.parse(`${process.env.SEED_DATE}T00:00:00Z`)
  : Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
if (Number.isNaN(refDate)) throw new Error('SEED_DATE must be YYYY-MM-DD');

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const rand = mulberry32(RNG_SEED);
const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;
const iso = (ms: number) => new Date(ms).toISOString();
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

// ---------- nodes (organic campus-walkway layout, rotated slightly to match street grain) ----------
const nodeId = (r: number, c: number) => `n-${r}-${c}`;
const nodes: NodeData[] = [];
const nodeLocal = new Map<string, { east: number; north: number }>();

const ANGLE = -0.12; // subtle campus alignment tilt (radians)
const COS_A = Math.cos(ANGLE);
const SIN_A = Math.sin(ANGLE);

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    // Organic deterministic jitter so the network does not look like a rigid square grid.
    const jitterX = Math.sin(r * 2.1 + c * 1.3) * 12;
    const jitterY = Math.cos(r * 1.7 - c * 1.9) * 10;

    const rawX = (c - (COLS - 1) / 2) * SPACING_X_M + jitterX;
    let rawY = (r - (ROWS - 1) / 2) * SPACING_Y_M + jitterY;

    // Gentle arch on row 0 middle nodes so the direct stairs shortcut (n-0-1 -> n-0-4)
    // is genuinely shorter by distance while still looking like a natural curved promenade.
    if (r === 0 && (c === 2 || c === 3)) rawY += 24;

    const east = rawX * COS_A - rawY * SIN_A;
    const north = rawX * SIN_A + rawY * COS_A;

    const id = nodeId(r, c);
    nodeLocal.set(id, { east, north });
    const p = offsetToLatLng(AREA.center, east, north);
    nodes.push({ id, lat: round6(p.lat), lng: round6(p.lng) });
  }
}

/** Creates a subtly curved 4-point polyline between two nodes so paths read like real walkways. */
function curvedCoordinates(from: string, to: string, bendFactor: number): [number, number][] {
  const a = nodeLocal.get(from)!;
  const b = nodeLocal.get(to)!;
  const dx = b.east - a.east;
  const dy = b.north - a.north;
  const len = Math.hypot(dx, dy) || 1;
  // Perpendicular unit vector
  const nx = -dy / len;
  const ny = dx / len;
  const offset = len * bendFactor;

  const pts: [number, number][] = [];
  for (const t of [0, 0.33, 0.67, 1]) {
    const curve = Math.sin(Math.PI * t) * offset;
    const east = a.east + dx * t + nx * curve;
    const north = a.north + dy * t + ny * curve;
    const ll = offsetToLatLng(AREA.center, east, north);
    pts.push([round6(ll.lng), round6(ll.lat)]);
  }
  return pts;
}

// ---------- segments ----------
interface Attrs {
  slopePct: number | null;
  widthCm: number | null;
  surface: Surface;
  obstacle: Obstacle;
  hasStairs: boolean;
  lastVerifiedAt: string | null;
  obstacleExpiresAt: string | null;
}

const fresh = (days: number) => iso(refDate - days * DAY);
const GOOD = (slope: number, width: number, verifiedDaysAgo: number): Attrs => ({
  slopePct: slope,
  widthCm: width,
  surface: 'smooth',
  obstacle: 'none',
  hasStairs: false,
  lastVerifiedAt: fresh(verifiedDaysAgo),
  obstacleExpiresAt: null,
});

function randomAttrs(): Attrs {
  const freshness = rand();
  return {
    slopePct: pick([-7, -5, -4, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]),
    widthCm: pick([90, 100, 110, 120, 130, 150, 180]),
    surface: pick(['smooth', 'smooth', 'paved', 'paved', 'cracked', 'uneven', 'gravel', 'broken'] as const),
    obstacle: rand() < 0.12 ? 'partial_permanent' : 'none',
    hasStairs: false,
    lastVerifiedAt:
      freshness < 0.4
        ? fresh(5 + Math.floor(rand() * 60))
        : freshness < 0.75
          ? fresh(100 + Math.floor(rand() * 200))
          : null,
    obstacleExpiresAt: null,
  };
}

// Fixed attributes for scenario segments (PRD 5.3). Keys are default grid ids.
const FIXED: Record<string, { id?: string; attrs: Attrs }> = {
  // Row 0 = R1 (shorter demo route). seg-demo-1 is in good condition.
  'h-0-0': { attrs: GOOD(1, 150, 6) },
  'h-0-1': { attrs: GOOD(2, 150, 6) },
  'h-0-2': { id: 'seg-demo-1', attrs: GOOD(1, 150, 4) },
  'h-0-3': { attrs: GOOD(2, 150, 6) },
  'h-0-4': { attrs: GOOD(1, 150, 6) },
  // Row 1 plus the outer verticals = R2 (longer, also accessible).
  'v-0-0': { attrs: GOOD(2, 140, 10) },
  'v-0-5': { attrs: GOOD(-2, 140, 10) },
  'h-1-0': { attrs: GOOD(1, 140, 12) },
  'h-1-1': { attrs: GOOD(0, 140, 12) },
  'h-1-2': { attrs: GOOD(1, 140, 12) },
  'h-1-3': { attrs: GOOD(-1, 140, 12) },
  'h-1-4': { attrs: GOOD(0, 140, 12) },
  // Inner connectors: passable but slightly penalized, so R2 stays the clean detour.
  'v-0-1': { attrs: { ...GOOD(2, 100, 15), surface: 'paved' } },
  'v-0-4': { attrs: { ...GOOD(-2, 100, 15), surface: 'paved' } },
  // 9% slope: forbidden for manual, allowed for electric.
  'v-0-2': { id: 'seg-steep-1', attrs: { ...GOOD(9, 130, 20), surface: 'paved' } },
  // 70 cm: forbidden for every profile.
  'v-0-3': { id: 'seg-narrow-1', attrs: GOOD(1, 70, 20) },
  // Incomplete data.
  'h-3-1': {
    id: 'seg-unknown-1',
    attrs: {
      slopePct: null,
      widthCm: null,
      surface: 'unknown',
      obstacle: 'none',
      hasStairs: false,
      lastVerifiedAt: null,
      obstacleExpiresAt: null,
    },
  },
  // Temporary obstacle expiring 7 days after the reference date.
  'h-2-3': {
    id: 'seg-temp-1',
    attrs: {
      ...GOOD(2, 130, 3),
      surface: 'paved',
      obstacle: 'partial_temporary',
      obstacleExpiresAt: iso(refDate + 7 * DAY),
    },
  },
};

const segments: SegmentBase[] = [];
function addSegment(id: string, from: string, to: string, attrs: Attrs, bendFactor: number) {
  const coordinates = curvedCoordinates(from, to, bendFactor);
  segments.push({
    id,
    fromNode: from,
    toNode: to,
    coordinates,
    lengthM: Math.round(polylineLengthM(coordinates) * 10) / 10,
    ...attrs,
    source: 'synthetic',
  });
}

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS - 1; c++) {
    const key = `h-${r}-${c}`;
    const attrs = randomAttrs();
    const fixed = FIXED[key];
    const bend = ((r + c) % 2 === 0 ? 1 : -1) * 0.045;
    addSegment(fixed?.id ?? `seg-${key}`, nodeId(r, c), nodeId(r, c + 1), fixed?.attrs ?? attrs, bend);
  }
}
for (let r = 0; r < ROWS - 1; r++) {
  for (let c = 0; c < COLS; c++) {
    const key = `v-${r}-${c}`;
    const attrs = randomAttrs();
    const fixed = FIXED[key];
    const bend = ((r + c) % 2 === 0 ? -1 : 1) * 0.04;
    addSegment(fixed?.id ?? `seg-${key}`, nodeId(r, c), nodeId(r + 1, c), fixed?.attrs ?? attrs, bend);
  }
}
// Shortest A to B by distance, but it has stairs.
addSegment(
  'seg-stairs-1',
  nodeId(0, 1),
  nodeId(0, 4),
  {
    slopePct: null,
    widthCm: 200,
    surface: 'paved',
    obstacle: 'none',
    hasStairs: true,
    lastVerifiedAt: fresh(30),
    obstacleExpiresAt: null,
  },
  0,
);

// ---------- POIs ----------
const nodeById = new Map(nodes.map((n) => [n.id, n]));
function poi(id: string, name: string, category: Poi['category'], node: string): Poi {
  const n = nodeById.get(node)!;
  return { id, name, category, lat: n.lat, lng: n.lng, nodeId: node };
}
const pois: Poi[] = [
  poi('poi-a', 'Titik A (Demo)', 'destination', nodeId(0, 0)),
  poi('poi-b', 'Titik B (Demo)', 'destination', nodeId(0, 5)),
  poi('poi-ramp', 'Ramp (simulasi)', 'ramp', nodeId(2, 1)),
  poi('poi-elevator', 'Lift (simulasi)', 'elevator', nodeId(3, 4)),
  poi('poi-toilet', 'Toilet disabilitas (simulasi)', 'accessible_toilet', nodeId(4, 2)),
  poi('poi-parking', 'Parkir aksesibel (simulasi)', 'accessible_parking', nodeId(2, 0)),
  poi('poi-c', 'Destinasi C (simulasi)', 'destination', nodeId(4, 5)),
  poi('poi-d', 'Destinasi D (simulasi)', 'destination', nodeId(4, 0)),
];

// ---------- users ----------
const users: DemoUser[] = [
  { id: 'me', name: 'Anda', reputation: 0 },
  { id: 'u1', name: 'Relawan Sari', reputation: 12 },
  { id: 'u2', name: 'Pengguna Budi', reputation: 3 },
  { id: 'u3', name: 'Pengguna Dewi', reputation: 0 },
  { id: 'u4', name: 'Pendamping Rudi', reputation: 5 },
  { id: 'u5', name: 'Pengguna Lina', reputation: 0 },
];

// ---------- initial pending reports ----------
const reports: Report[] = [
  {
    id: 'rep-seed-1',
    segmentId: 'seg-h-3-3',
    authorId: 'u2',
    surface: 'cracked',
    note: 'Permukaan retak di bagian tengah (contoh data simulasi).',
    photoCount: 0,
    photoNames: [],
    isTemporary: false,
    status: 'pending',
    createdAt: iso(refDate - DAY),
  },
  {
    id: 'rep-seed-2',
    segmentId: 'seg-v-2-4',
    authorId: 'u3',
    obstacle: 'partial_temporary',
    note: 'Ada material bangunan menutup separuh jalur (contoh data simulasi).',
    photoCount: 0,
    photoNames: [],
    isTemporary: true,
    status: 'pending',
    createdAt: iso(refDate - 2 * DAY),
  },
  {
    id: 'rep-seed-3',
    segmentId: 'seg-h-4-1',
    authorId: 'u5',
    widthCm: 85,
    photoCount: 0,
    photoNames: [],
    isTemporary: false,
    status: 'pending',
    createdAt: iso(refDate - 3 * 3_600_000),
  },
];

// ---------- write ----------
const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data');
mkdirSync(outDir, { recursive: true });
const write = (name: string, data: unknown) =>
  writeFileSync(resolve(outDir, name), JSON.stringify(data, null, 2) + '\n');
write('nodes.json', nodes);
write('segments.json', segments);
write('pois.json', pois);
write('users.json', users);
write('reports.seed.json', reports);
console.log(
  `Seed written to ${outDir}: ${nodes.length} nodes, ${segments.length} segments, ${pois.length} POIs (ref ${iso(refDate)})`,
);
