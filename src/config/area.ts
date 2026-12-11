// Test area of the simulation (±500 m x 500 m) centered around Universitas Brawijaya, Malang,
// as confirmed by the project owner. All seed coordinates are generated as meter offsets
// from this center (run `pnpm seed` after changing). Segment data remains synthetic.
export const AREA = {
  center: { lat: -7.9525, lng: 112.6139 },
  zoom: 16.3,
} as const;
