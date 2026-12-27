import { decodePolyline } from './geo';
import type { LatLon, Route, Vehicle } from './types';

export type ErrorCode = 'errorNetwork' | 'errorNoRoute' | 'errorBusy' | 'errorTooFar';

export class AppError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

export function buildRequest(from: LatLon, to: LatLon, vehicle: Vehicle, heading?: number | null) {
  const origin: Record<string, number> = { lat: from.lat, lon: from.lon };
  if (heading != null && heading >= 0) {
    origin.heading = Math.round(heading) % 360;
    origin.heading_tolerance = 60;
  }
  return { locations: [origin, { lat: to.lat, lon: to.lon }], costing: vehicle, units: 'kilometers' };
}

interface RawManeuver {
  type: number;
  street_names?: string[];
  begin_street_names?: string[];
  begin_shape_index: number;
  roundabout_exit_count?: number;
}

export function parseRoute(json: any): Route {
  const trip = json?.trip;
  if (!trip?.legs?.length) throw new AppError('errorNoRoute');
  const points: LatLon[] = [];
  const maneuvers: Route['maneuvers'] = [];
  for (const leg of trip.legs) {
    const offset = points.length;
    points.push(...decodePolyline(leg.shape));
    for (const m of leg.maneuvers as RawManeuver[]) {
      maneuvers.push({
        type: m.type,
        street: (m.begin_street_names ?? m.street_names ?? [])[0] ?? '',
        beginIndex: offset + m.begin_shape_index,
        roundaboutExit: m.roundabout_exit_count,
      });
    }
  }
  if (points.length < 2 || maneuvers.length === 0) throw new AppError('errorNoRoute');
  return { points, maneuvers, lengthM: trip.summary.length * 1000, timeS: trip.summary.time };
}

/** Map Valhalla's HTTP errors to a message the rider can act on. */
export function errorFor(status: number, body: any): AppError {
  if (status === 429) return new AppError('errorBusy');
  if (body?.error_code === 154) return new AppError('errorTooFar');
  if (status === 400) return new AppError('errorNoRoute');
  return new AppError('errorNetwork');
}
