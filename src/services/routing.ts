import type { LatLon, Route, Vehicle } from '../core/types';
import { AppError, buildRequest, errorFor, parseRoute } from '../core/valhalla';
import { fetchWithTimeout, rateLimiter } from './net';

const limit = rateLimiter();

export async function fetchRoute(
  server: string, from: LatLon, to: LatLon, vehicle: Vehicle, heading?: number | null,
): Promise<Route> {
  await limit();
  let response: Response;
  let body: any;
  try {
    response = await fetchWithTimeout(`${server.replace(/\/+$/, '')}/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildRequest(from, to, vehicle, heading)),
    });
    body = await response.json().catch(() => null);
  } catch {
    throw new AppError('errorNetwork');
  }
  if (!response.ok) throw errorFor(response.status, body);
  return parseRoute(body);
}
