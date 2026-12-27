import { parseCoordinates, type Place } from '../core/places';
import type { Lang, LatLon } from '../core/types';
import { AppError } from '../core/valhalla';
import { fetchWithTimeout, rateLimiter } from './net';

const limit = rateLimiter();

/** Only called when the user presses Search: Nominatim forbids search-as-you-type. */
export async function searchPlaces(server: string, query: string, lang: Lang, near?: LatLon): Promise<Place[]> {
  const text = query.trim();
  if (!text) return [];
  const direct = parseCoordinates(text);
  if (direct) return [{ ...direct, name: `${direct.lat.toFixed(5)}, ${direct.lon.toFixed(5)}` }];

  const params = [`format=jsonv2`, `limit=6`, `accept-language=${lang}`, `q=${encodeURIComponent(text)}`];
  if (near) {
    // Prefer (but do not require) results around the rider.
    params.push(`viewbox=${near.lon - 0.5},${near.lat + 0.5},${near.lon + 0.5},${near.lat - 0.5}`);
  }
  await limit();
  let response: Response;
  let list: any;
  try {
    response = await fetchWithTimeout(`${server.replace(/\/+$/, '')}/search?${params.join('&')}`);
    list = response.ok ? await response.json() : null;
  } catch {
    throw new AppError('errorNetwork');
  }
  if (response.status === 429) throw new AppError('errorBusy');
  if (!Array.isArray(list)) throw new AppError('errorNetwork');
  return list
    .map((r: any) => ({ lat: Number(r.lat), lon: Number(r.lon), name: String(r.display_name ?? '') }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
}
