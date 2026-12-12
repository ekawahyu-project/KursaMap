/**
 * Deterministic synthetic seed generator aligned with real Universitas Brawijaya campus streets.
 * Usage: pnpm seed            (reference date = today, UTC midnight)
 *        SEED_DATE=2026-12-11 pnpm seed
 * All coordinates are meter offsets from AREA.center (scripts/ub-roads.json).
 * Accessibility attributes are synthetic (`source: "synthetic"`).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREA } from '../src/config/area';
import { offsetToLatLng, polylineLengthM } from '../src/lib/geo';
import type { DemoUser, NodeData, Obstacle, Poi, Report, SegmentBase, Surface } from '../src/types';

const DAY = 86_400_000;
const RNG_SEED = 20_251_211;
const __dir = dirname(fileURLToPath(import.meta.url));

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

interface RawRoadData {
  nodes: { id: string; east: number; north: number }[];
  segments: { id: string; from: string; to: string; offsets: [number, number][] }[];
  landmarks: {
    gerbangVeteran: string;
    perpus: string;
    rektorat: string;
    bundaran: string;
    feb: string;
    sakri: string;
    filkom: string;
    fia: string;
    teknik: string;
    fmipa: string;
    fpik: string;
    poliklinik: string;
  };
}

const raw: RawRoadData = JSON.parse(readFileSync(resolve(__dir, 'ub-roads.json'), 'utf8'));
const lm = raw.landmarks;

// ---------- nodes ----------
const nodes: NodeData[] = raw.nodes.map((n) => {
  const p = offsetToLatLng(AREA.center, n.east, n.north);
  return { id: n.id, lat: round6(p.lat), lng: round6(p.lng) };
});
const nodeById = new Map(nodes.map((n) => [n.id, n]));

// ---------- shortest path helper on raw geometry ----------
interface RawSeg {
  id: string;
  from: string;
  to: string;
  coordinates: [number, number][];
  lengthM: number;
}

const rawSegs: RawSeg[] = raw.segments.map((s) => {
  const coordinates: [number, number][] = s.offsets.map(([e, n]) => {
    const ll = offsetToLatLng(AREA.center, e, n);
    return [round6(ll.lng), round6(ll.lat)];
  });
  return {
    id: s.id,
    from: s.from,
    to: s.to,
    coordinates,
    lengthM: Math.round(polylineLengthM(coordinates) * 10) / 10,
  };
});

function shortestPathSegs(start: string, goal: string, banned: Set<string>): string[] | null {
  const dist = new Map<string, number>([[start, 0]]);
  const prev = new Map<string, { node: string; segId: string }>();
  const visited = new Set<string>();
  const adj = new Map<string, { to: string; segId: string; len: number }[]>();
  for (const s of rawSegs) {
    if (banned.has(s.id)) continue;
    if (!adj.has(s.from)) adj.set(s.from, []);
    if (!adj.has(s.to)) adj.set(s.to, []);
    adj.get(s.from)!.push({ to: s.to, segId: s.id, len: s.lengthM });
    adj.get(s.to)!.push({ to: s.from, segId: s.id, len: s.lengthM });
  }
  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [k, v] of dist) {
      if (!visited.has(k) && v < best) {
        best = v;
        u = k;
      }
    }
    if (!u || u === goal) break;
    visited.add(u);
    for (const e of adj.get(u) ?? []) {
      const alt = best + e.len;
      if (alt < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, alt);
        prev.set(e.to, { node: u, segId: e.segId });
      }
    }
  }
  if (!prev.has(goal)) return null;
  const out: string[] = [];
  let cur = goal;
  while (cur !== start) {
    const step = prev.get(cur)!;
    out.push(step.segId);
    cur = step.node;
  }
  return out.reverse();
}

// Primary route R1: Gerbang Veteran -> FILKOM
const r1Segs = shortestPathSegs(lm.gerbangVeteran, lm.filkom, new Set());
if (!r1Segs || r1Segs.length === 0) throw new Error('No R1 path found in UB road graph');

// Pick a non-bridge segment on R1 to be `seg-demo-1` so blocking it reroutes cleanly to R2.
let demoSegRawId: string | null = null;
let r2Segs: string[] | null = null;
for (let i = r1Segs.length - 1; i >= 0; i--) {
  const candidate = r1Segs[i]!;
  const alt = shortestPathSegs(lm.gerbangVeteran, lm.filkom, new Set([candidate]));
  if (alt && alt.length > 0) {
    demoSegRawId = candidate;
    r2Segs = alt;
    break;
  }
}
if (!demoSegRawId || !r2Segs) throw new Error('Could not find non-bridge seg-demo-1 on R1');

const protectedIds = new Set([...r1Segs, ...r2Segs]);

// Pick 4 distinct non-protected segments for scenario fixtures (PRD 5.3).
const nonProtected = rawSegs.filter((s) => !protectedIds.has(s.id));
// Prefer a segment touching Perpus UB for seg-temp-1 (just like the orange warning loop in reference).
const nearPerpus = nonProtected.find((s) => s.from === lm.perpus || s.to === lm.perpus);
const tempRawId = nearPerpus?.id ?? nonProtected[0]!.id;
const restNonProtected = nonProtected.filter((s) => s.id !== tempRawId);
const steepRawId = restNonProtected[0]!.id;
const narrowRawId = restNonProtected[1]!.id;
const unknownRawId = restNonProtected[2]!.id;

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
    slopePct: pick([-5, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]),
    widthCm: pick([110, 120, 140, 150, 160, 180]),
    surface: pick(['smooth', 'smooth', 'paved', 'paved', 'cracked', 'uneven'] as const),
    obstacle: rand() < 0.08 ? 'partial_permanent' : 'none',
    hasStairs: false,
    lastVerifiedAt:
      freshness < 0.45
        ? fresh(5 + Math.floor(rand() * 60))
        : freshness < 0.78
          ? fresh(100 + Math.floor(rand() * 180))
          : null,
    obstacleExpiresAt: null,
  };
}

const segments: SegmentBase[] = rawSegs.map((s) => {
  let id = s.id;
  let attrs: Attrs;

  if (s.id === demoSegRawId) {
    id = 'seg-demo-1';
    attrs = GOOD(1, 160, 4);
  } else if (r1Segs.includes(s.id)) {
    attrs = GOOD(1, 160, 6);
  } else if (r2Segs.includes(s.id)) {
    attrs = GOOD(2, 150, 10);
  } else if (s.id === steepRawId) {
    id = 'seg-steep-1';
    attrs = { ...GOOD(9, 130, 20), surface: 'paved' };
  } else if (s.id === narrowRawId) {
    id = 'seg-narrow-1';
    attrs = GOOD(1, 70, 20);
  } else if (s.id === unknownRawId) {
    id = 'seg-unknown-1';
    attrs = {
      slopePct: null,
      widthCm: null,
      surface: 'unknown',
      obstacle: 'none',
      hasStairs: false,
      lastVerifiedAt: null,
      obstacleExpiresAt: null,
    };
  } else if (s.id === tempRawId) {
    id = 'seg-temp-1';
    attrs = {
      ...GOOD(2, 140, 3),
      surface: 'paved',
      obstacle: 'partial_temporary',
      obstacleExpiresAt: iso(refDate + 7 * DAY),
    };
  } else {
    attrs = randomAttrs();
  }

  return {
    id,
    fromNode: s.from,
    toNode: s.to,
    coordinates: s.coordinates,
    lengthM: s.lengthM,
    ...attrs,
    source: 'synthetic',
  };
});

// Diagonal stairs shortcut between Bundaran UB and FILKOM (geometrically shorter, forbidden).
const nBundaran = nodeById.get(lm.bundaran)!;
const nFilkom = nodeById.get(lm.filkom)!;
const stairsCoords: [number, number][] = [
  [nBundaran.lng, nBundaran.lat],
  [nFilkom.lng, nFilkom.lat],
];
segments.push({
  id: 'seg-stairs-1',
  fromNode: lm.bundaran,
  toNode: lm.filkom,
  coordinates: stairsCoords,
  lengthM: Math.round(polylineLengthM(stairsCoords) * 10) / 10,
  slopePct: null,
  widthCm: 200,
  surface: 'paved',
  obstacle: 'none',
  hasStairs: true,
  source: 'synthetic',
  lastVerifiedAt: fresh(25),
  obstacleExpiresAt: null,
});

// ---------- POIs ----------
function poi(id: string, name: string, category: Poi['category'], node: string): Poi {
  const n = nodeById.get(node)!;
  return { id, name, category, lat: n.lat, lng: n.lng, nodeId: node };
}

const pois: Poi[] = [
  poi('poi-a', 'Gerbang Veteran (Titik A)', 'destination', lm.gerbangVeteran),
  poi('poi-b', 'FILKOM UB (Titik B)', 'destination', lm.filkom),
  poi('poi-perpus', 'Perpustakaan UB', 'destination', lm.perpus),
  poi('poi-rektorat', 'Rektorat UB', 'destination', lm.rektorat),
  poi('poi-feb', 'FEB UB', 'destination', lm.feb),
  poi('poi-sakri', 'Samantha Krida (Sakri)', 'destination', lm.sakri),
  poi('poi-fia', 'FIA UB', 'destination', lm.fia),
  poi('poi-teknik', 'Fakultas Teknik UB', 'destination', lm.teknik),
  poi('poi-fmipa', 'FMIPA UB', 'destination', lm.fmipa),
  poi('poi-fpik', 'FPIK UB', 'destination', lm.fpik),
  poi('poi-poliklinik', 'Poliklinik UB', 'destination', lm.poliklinik),
  poi('poi-ramp', 'Ramp Bundaran UB (simulasi)', 'ramp', lm.bundaran),
  poi('poi-elevator', 'Lift Rektorat (simulasi)', 'elevator', lm.rektorat),
  poi('poi-toilet', 'Toilet Disabilitas Perpus (simulasi)', 'accessible_toilet', lm.perpus),
  poi('poi-parking', 'Parkir Aksesibel FEB (simulasi)', 'accessible_parking', lm.feb),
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
const sampleIds = restNonProtected.slice(3, 6).map((s) => s.id);
const reports: Report[] = [
  {
    id: 'rep-seed-1',
    segmentId: sampleIds[0] ?? 'seg-ub-1',
    authorId: 'u2',
    surface: 'cracked',
    note: 'Permukaan trotoar retak di dekat persimpangan (contoh data simulasi).',
    photoCount: 0,
    photoNames: [],
    isTemporary: false,
    status: 'pending',
    createdAt: iso(refDate - DAY),
  },
  {
    id: 'rep-seed-2',
    segmentId: sampleIds[1] ?? 'seg-ub-2',
    authorId: 'u3',
    obstacle: 'partial_temporary',
    note: 'Ada perbaikan saluran air menutup separuh jalur (contoh data simulasi).',
    photoCount: 0,
    photoNames: [],
    isTemporary: true,
    status: 'pending',
    createdAt: iso(refDate - 2 * DAY),
  },
  {
    id: 'rep-seed-3',
    segmentId: sampleIds[2] ?? 'seg-ub-3',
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
const outDir = resolve(__dir, '../public/data');
mkdirSync(outDir, { recursive: true });
const write = (name: string, data: unknown) =>
  writeFileSync(resolve(outDir, name), JSON.stringify(data, null, 2) + '\n');
write('nodes.json', nodes);
write('segments.json', segments);
write('pois.json', pois);
write('users.json', users);
write('reports.seed.json', reports);
console.log(
  `UB road seed written: ${nodes.length} nodes, ${segments.length} segments, ${pois.length} POIs (R1=${r1Segs.length} segs, R2=${r2Segs.length} segs, demo=${demoSegRawId})`,
);
