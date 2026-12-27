import type { LatLon } from './types';

export interface Place extends LatLon {
  name: string;
}

const valid = (lat: number, lon: number): LatLon | null =>
  Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;

/** Accepts "10.77, 106.69" or a full Google Maps link. Returns null for ordinary text. */
export function parseCoordinates(input: string): LatLon | null {
  const text = input.trim();
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const patterns = /^https?:\/\//i.test(text)
    ? [`!3d${num}!4d${num}`, `[?&](?:q|query|destination|ll)=${num}(?:,|%2C)${num}`, `@${num},${num}`]
    : [`^${num}\\s*[,; ]\\s*${num}$`];
  for (const pattern of patterns) {
    const m = text.match(new RegExp(pattern));
    if (m) return valid(Number(m[1]), Number(m[2]));
  }
  return null;
}
