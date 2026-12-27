import type { LatLon } from './types';

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance from each route point to the start, measured along the route. */
export function cumulative(points: LatLon[]): number[] {
  const out = [0];
  for (let i = 1; i < points.length; i++) {
    out.push(out[i - 1] + distanceM(points[i - 1], points[i]));
  }
  return out;
}

/** Project p onto segment ab (flat-earth approximation, fine for street-length segments). */
export function projectOnSegment(p: LatLon, a: LatLon, b: LatLon): { t: number; distance: number } {
  const k = Math.cos(rad(a.lat));
  const bx = (b.lon - a.lon) * k;
  const by = b.lat - a.lat;
  const px = (p.lon - a.lon) * k;
  const py = p.lat - a.lat;
  const len2 = bx * bx + by * by;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
  const q = { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
  return { t, distance: distanceM(p, q) };
}

export interface Snap {
  along: number;
  offset: number;
}

/**
 * Snap a position onto the route. Segments near the last known progress win, so a route that
 * crosses or doubles back over itself does not make progress jump.
 */
export function snapToRoute(p: LatLon, points: LatLon[], cum: number[], lastAlong: number): Snap {
  const search = (from: number, to: number): Snap => {
    let best: Snap = { along: lastAlong, offset: Infinity };
    for (let i = 0; i < points.length - 1; i++) {
      if (cum[i + 1] < from || cum[i] > to) continue;
      const { t, distance } = projectOnSegment(p, points[i], points[i + 1]);
      if (distance < best.offset) {
        best = { along: cum[i] + t * (cum[i + 1] - cum[i]), offset: distance };
      }
    }
    return best;
  };
  const near = search(lastAlong - 150, lastAlong + 400);
  if (near.offset <= 35) return near;
  // Lost the local window (tunnel, GPS gap): look further ahead and behind.
  const all = search(0, Infinity);
  return all.offset + 15 < near.offset ? all : near;
}

/** Decode a Google/Valhalla encoded polyline. Valhalla uses precision 6. */
export function decodePolyline(encoded: string, precision = 6): LatLon[] {
  const factor = 10 ** precision;
  const out: LatLon[] = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (i >= encoded.length) throw new Error('Truncated polyline');
      byte = encoded.charCodeAt(i++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < encoded.length) {
    lat += next();
    lon += next();
    out.push({ lat: lat / factor, lon: lon / factor });
  }
  return out;
}

/** Point at a given distance along the route (used by the simulator). */
export function pointAt(points: LatLon[], cum: number[], along: number): LatLon {
  if (along <= 0) return points[0];
  for (let i = 1; i < points.length; i++) {
    if (cum[i] >= along) {
      const seg = cum[i] - cum[i - 1];
      const t = seg === 0 ? 0 : (along - cum[i - 1]) / seg;
      const a = points[i - 1];
      const b = points[i];
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
    }
  }
  return points[points.length - 1];
}
