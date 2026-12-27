import { cumulative } from '../src/core/geo';
import type { Route } from '../src/core/types';

/** An L-shaped trip in central HCMC: ~1.1 km north, turn right, ~650 m east. */
const LAT0 = 10.772;
const LON0 = 106.698;
export const M_LAT = 111195;
export const M_LON = 111195 * Math.cos((LAT0 * Math.PI) / 180);
export const at = (north: number, east: number) => ({ lat: LAT0 + north / M_LAT, lon: LON0 + east / M_LON });

const line = (from: [number, number], to: [number, number], stepM = 50) => {
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / stepM));
  return Array.from({ length: n }, (_, i) =>
    at(from[0] + ((to[0] - from[0]) * (i + 1)) / n, from[1] + ((to[1] - from[1]) * (i + 1)) / n));
};

export const ROUTE: Route = (() => {
  const first = [at(0, 0), ...line([0, 0], [1100, 0])];
  const points = [...first, ...line([1100, 0], [1100, 650])];
  return {
    points,
    maneuvers: [
      { type: 1, street: 'Pasteur', beginIndex: 0 },
      { type: 10, street: 'Lê Duẩn', beginIndex: first.length - 1 },
      { type: 4, street: '', beginIndex: points.length - 1 },
    ],
    lengthM: cumulative(points)[points.length - 1],
    timeS: 240,
  };
})();

export function encodePolyline(points: { lat: number; lon: number }[]): string {
  let out = '';
  let prevLat = 0;
  let prevLon = 0;
  const put = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    while (n >= 0x20) {
      out += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    out += String.fromCharCode(n + 63);
  };
  for (const p of points) {
    const lat = Math.round(p.lat * 1e6);
    const lon = Math.round(p.lon * 1e6);
    put(lat - prevLat);
    put(lon - prevLon);
    prevLat = lat;
    prevLon = lon;
  }
  return out;
}

export const valhallaBody = (route: Route) => ({
  trip: {
    status: 0,
    summary: { length: route.lengthM / 1000, time: route.timeS },
    legs: [{
      shape: encodePolyline(route.points),
      maneuvers: route.maneuvers.map((m) => ({
        type: m.type, begin_shape_index: m.beginIndex, street_names: m.street ? [m.street] : undefined,
      })),
    }],
  },
});
