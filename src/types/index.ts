export type Surface =
  | 'smooth'
  | 'paved'
  | 'cracked'
  | 'uneven'
  | 'gravel'
  | 'sand_mud'
  | 'broken'
  | 'unknown';
export type Obstacle = 'none' | 'partial_temporary' | 'partial_permanent' | 'blocked' | 'stairs';
export type WheelchairProfile = 'manual' | 'electric' | 'assisted';
export type Role = 'user' | 'moderator' | 'manager';

export interface NodeData {
  id: string;
  lat: number;
  lng: number;
}

export interface SegmentBase {
  id: string;
  fromNode: string;
  toNode: string;
  coordinates: [number, number][]; // [lng, lat]
  lengthM: number;
  slopePct: number | null; // signed: + = uphill from fromNode to toNode
  widthCm: number | null;
  surface: Surface;
  obstacle: Obstacle;
  hasStairs: boolean;
  source: 'synthetic';
  lastVerifiedAt: string | null;
  obstacleExpiresAt: string | null;
}

export type PoiCategory =
  | 'ramp'
  | 'elevator'
  | 'accessible_toilet'
  | 'accessible_parking'
  | 'destination';

export interface Poi {
  id: string;
  name: string;
  category: PoiCategory;
  lat: number;
  lng: number;
  nodeId: string;
}

export interface DemoUser {
  id: string;
  name: string;
  reputation: number;
}

export type ReportStatus = 'pending' | 'verified' | 'rejected' | 'expired';

export interface Report {
  id: string;
  segmentId: string;
  authorId: string;
  slopePct?: number;
  widthCm?: number;
  surface?: Surface;
  obstacle?: Obstacle;
  note?: string;
  photoCount: number;
  photoNames: string[];
  isTemporary: boolean;
  expiresAt?: string;
  status: ReportStatus;
  reviewNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface Vote {
  id: string;
  reportId: string;
  userId: string;
  vote: 'agree' | 'disagree';
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  segmentId: string;
  reportId: string;
  changed: Record<string, { from: unknown; to: unknown }>;
  at: string;
}

export type Feasibility = 'impassable' | 'difficult' | 'ok' | 'unknown';
export type AlternativeId = 'most_accessible' | 'balanced' | 'fastest_feasible';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RoutePoint extends LatLng {
  label: string;
  poiId?: string;
}

export interface DifficultPoint {
  segmentId: string;
  reason: string;
  lat: number;
  lng: number;
}

export interface RouteResult {
  id: AlternativeId;
  label: string;
  coordinates: [number, number][];
  distanceM: number;
  estimatedMinutes: number;
  accessibilityScore: number;
  difficultPoints: DifficultPoint[];
  unverifiedSegmentCount: number;
  segmentIds: string[];
}

export type RoutingErrorCode =
  | 'NO_ACCESSIBLE_ROUTE'
  | 'ORIGIN_OUT_OF_AREA'
  | 'DESTINATION_OUT_OF_AREA'
  | 'SAME_POINT';

export type RoutingOutcome =
  | { ok: true; routes: RouteResult[] }
  | { ok: false; error: RoutingErrorCode; blockingSegmentIds: string[] };

export interface ActiveRoute {
  origin: RoutePoint;
  destination: RoutePoint;
  profile: WheelchairProfile;
  selectedId: AlternativeId;
  segmentIds: string[];
  distanceM: number;
  score: number;
}

export interface SeedData {
  nodes: NodeData[];
  segments: SegmentBase[];
  pois: Poi[];
  users: DemoUser[];
  reports: Report[];
}

export type SegmentOverride = Partial<SegmentBase>;
