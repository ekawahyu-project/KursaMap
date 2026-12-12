// Accessibility thresholds aligned with Permen PUPR No. 14/PRT/M/2017
// (Persyaratan Kemudahan Bangunan Gedung & Lingkungan).
// - Max outdoor ramp longitudinal slope: 8.33% (1:12); gentle comfort threshold: 5% (1:20).
// - Preferred two-way pedestrian sidewalk width: 150 cm; minimum single-wheelchair clear width: 90 cm.
// - Max cross-slope: 3.49% (2 deg); max surface joint/bump: 1.25 cm; landing interval: 9 m.

export const PUPR_STANDARDS = {
  reference: 'Permen PUPR No. 14/PRT/M/2017',
  maxOutdoorRampSlopePct: 8.33, // 1:12
  comfortableSlopePct: 5.0, // 1:20
  maxCrossSlopePct: 3.49, // 2 degrees
  maxSurfaceBumpCm: 1.25,
  minSidewalkWidthCm: 150,
  minRampWidthCm: 120,
  minClearWidthCm: 90,
  landingIntervalM: 9,
} as const;

export const WHEELCHAIR_PROFILES = {
  manual: {
    slopeSoftPct: PUPR_STANDARDS.comfortableSlopePct,
    slopeHardPct: PUPR_STANDARDS.maxOutdoorRampSlopePct,
    minWidthCm: PUPR_STANDARDS.minClearWidthCm,
    preferredWidthCm: PUPR_STANDARDS.minSidewalkWidthCm,
  },
  electric: {
    slopeSoftPct: 6,
    slopeHardPct: 10,
    minWidthCm: PUPR_STANDARDS.minClearWidthCm,
    preferredWidthCm: PUPR_STANDARDS.minSidewalkWidthCm,
  },
  assisted: {
    slopeSoftPct: PUPR_STANDARDS.comfortableSlopePct,
    slopeHardPct: PUPR_STANDARDS.maxOutdoorRampSlopePct,
    minWidthCm: PUPR_STANDARDS.minClearWidthCm,
    preferredWidthCm: PUPR_STANDARDS.minSidewalkWidthCm,
  },
} as const;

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
