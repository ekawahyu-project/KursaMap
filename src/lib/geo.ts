import type { LatLng } from '../types';

const EARTH_RADIUS_M = 6_371_008.8;
const DEG = Math.PI / 180;

export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * DEG;
  const dLng = (b.lng - a.lng) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Converts an offset in meters (east, north) from `center` into lat/lng. */
export function offsetToLatLng(center: LatLng, eastM: number, northM: number): LatLng {
  const lat = center.lat + (northM / EARTH_RADIUS_M) / DEG;
  const lng = center.lng + (eastM / (EARTH_RADIUS_M * Math.cos(center.lat * DEG))) / DEG;
  return { lat, lng };
}

/** Length in meters of a [lng, lat] polyline. */
export function polylineLengthM(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const p = coords[i - 1]!;
    const q = coords[i]!;
    total += haversineM({ lng: p[0], lat: p[1] }, { lng: q[0], lat: q[1] });
  }
  return total;
}

/** Point halfway along a [lng, lat] polyline (by length). */
export function polylineMidpoint(coords: [number, number][]): LatLng {
  const half = polylineLengthM(coords) / 2;
  let walked = 0;
  for (let i = 1; i < coords.length; i++) {
    const p = coords[i - 1]!;
    const q = coords[i]!;
    const step = haversineM({ lng: p[0], lat: p[1] }, { lng: q[0], lat: q[1] });
    if (walked + step >= half && step > 0) {
      const t = (half - walked) / step;
      return { lng: p[0] + (q[0] - p[0]) * t, lat: p[1] + (q[1] - p[1]) * t };
    }
    walked += step;
  }
  const first = coords[0] ?? [0, 0];
  return { lng: first[0], lat: first[1] };
}
