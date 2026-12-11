import { z } from 'zod';
import type { SeedData } from '../types';

const SurfaceSchema = z.enum([
  'smooth',
  'paved',
  'cracked',
  'uneven',
  'gravel',
  'sand_mud',
  'broken',
  'unknown',
]);

const ObstacleSchema = z.enum([
  'none',
  'partial_temporary',
  'partial_permanent',
  'blocked',
  'stairs',
]);

const NodeSchema = z.object({
  id: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
});

const SegmentSchema = z.object({
  id: z.string().min(1),
  fromNode: z.string().min(1),
  toNode: z.string().min(1),
  coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
  lengthM: z.number().nonnegative(),
  slopePct: z.number().nullable(),
  widthCm: z.number().nullable(),
  surface: SurfaceSchema,
  obstacle: ObstacleSchema,
  hasStairs: z.boolean(),
  source: z.literal('synthetic'),
  lastVerifiedAt: z.string().nullable(),
  obstacleExpiresAt: z.string().nullable(),
});

const PoiSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum([
    'ramp',
    'elevator',
    'accessible_toilet',
    'accessible_parking',
    'destination',
  ]),
  lat: z.number(),
  lng: z.number(),
  nodeId: z.string().min(1),
});

const UserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  reputation: z.number().nonnegative(),
});

const ReportSchema = z.object({
  id: z.string().min(1),
  segmentId: z.string().min(1),
  authorId: z.string().min(1),
  slopePct: z.number().optional(),
  widthCm: z.number().optional(),
  surface: SurfaceSchema.optional(),
  obstacle: ObstacleSchema.optional(),
  note: z.string().optional(),
  photoCount: z.number().int().nonnegative(),
  photoNames: z.array(z.string()),
  isTemporary: z.boolean(),
  expiresAt: z.string().optional(),
  status: z.enum(['pending', 'verified', 'rejected', 'expired']),
  reviewNote: z.string().optional(),
  createdAt: z.string(),
  resolvedAt: z.string().optional(),
});

export const SeedBundleSchema = z.object({
  nodes: z.array(NodeSchema).min(1),
  segments: z.array(SegmentSchema).min(1),
  pois: z.array(PoiSchema).min(1),
  users: z.array(UserSchema).min(1),
  reports: z.array(ReportSchema),
});

export function parseSeedData(raw: unknown): SeedData {
  return SeedBundleSchema.parse(raw);
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  return res.json();
}

export async function loadSeedData(): Promise<SeedData> {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  const [nodes, segments, pois, users, reports] = await Promise.all([
    fetchJson(`${prefix}data/nodes.json`),
    fetchJson(`${prefix}data/segments.json`),
    fetchJson(`${prefix}data/pois.json`),
    fetchJson(`${prefix}data/users.json`),
    fetchJson(`${prefix}data/reports.seed.json`),
  ]);
  return parseSeedData({ nodes, segments, pois, users, reports });
}
