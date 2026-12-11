// All thresholds below are INITIAL ASSUMPTIONS for the simulation only.
// They must be validated by the project owner against official standards
// (e.g. Permen PUPR No. 14 Tahun 2017) before any use outside this prototype.

export const WHEELCHAIR_PROFILES = {
  manual: { slopeSoftPct: 5, slopeHardPct: 8, minWidthCm: 90, preferredWidthCm: 120 },
  electric: { slopeSoftPct: 6, slopeHardPct: 10, minWidthCm: 90, preferredWidthCm: 120 },
  assisted: { slopeSoftPct: 5, slopeHardPct: 8, minWidthCm: 90, preferredWidthCm: 120 },
} as const; // TODO: validasi ke standar resmi

export const WEIGHTS = { slope: 1.0, width: 0.8, surface: 1.0, obstacle: 1.5 } as const;

export const SURFACE_PENALTY = {
  smooth: 0,
  paved: 0.2,
  cracked: 1.0,
  uneven: 1.5,
  gravel: 2.0,
  sand_mud: 3.0,
  broken: 3.5,
  unknown: 1.0,
} as const;

export const OBSTACLE_PENALTY = { none: 0, partial_temporary: 1.5, partial_permanent: 2.0 } as const;
// 'blocked' and 'stairs' are impassable (Infinity)

export const UNKNOWN_PENALTY = { slope: 1.0, width: 0.7 } as const;

export const FRESHNESS = {
  freshDays: 90,
  freshFactor: 1.0,
  staleFactor: 1.2,
  unverifiedFactor: 1.5,
} as const;

export const ALTERNATIVES = {
  most_accessible: { label: 'Paling Aksesibel', penaltyScale: 1.0 },
  balanced: { label: 'Seimbang', penaltyScale: 0.5 },
  fastest_feasible: { label: 'Tercepat-Layak', penaltyScale: 0.2 },
} as const;

export const ROUTING = {
  walkSpeedKmh: 3,
  snapMaxMeters: 100,
  scoreNormalizer: 4.0,
  downhillFactor: 0.5,
} as const;

export const VERIFICATION = {
  confirmationsRequired: 2,
  trustedReputation: 10,
  reputationOnVerified: 2,
  reputationOnRejected: -3,
  duplicateWindowHours: 48,
  tempReportDefaultTtlDays: 7,
  maxPhotosPerReport: 3,
  maxNoteLength: 500,
} as const;

// Slope band boundaries used by the cost function (section 7.4 of PRD).
export const SLOPE_FLAT_MAX_PCT = 3;
export const SLOPE_GENTLE_PENALTY = 0.5;
export const SLOPE_STEEP_BASE_PENALTY = 1.5;
export const SLOPE_STEEP_RANGE_PENALTY = 1.5;
export const WIDTH_NARROW_PENALTY = 0.5;

// A segment attribute penalty at or above this value marks it "difficult".
export const DIFFICULT_PENALTY_THRESHOLD = 1.0;

// Max blocking segments reported when no accessible route exists.
export const MAX_BLOCKING_SEGMENTS = 5;
