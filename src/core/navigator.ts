import { cumulative, distanceM, snapToRoute } from './geo';
import type { Fix, Maneuver, Route, Vehicle } from './types';

export const THRESHOLDS: Record<Vehicle, number[]> = {
  motor_scooter: [500, 200, 50],
  auto: [500, 200, 70],
  bicycle: [200, 80, 30],
  pedestrian: [100, 40, 15],
};

export type NavEvent =
  | { kind: 'turn'; maneuver: Maneuver; distance: number; then?: Maneuver }
  | { kind: 'arrive'; maneuver: Maneuver }
  | { kind: 'offRoute' };

export interface NavState {
  along: number;
  /** furthest progress reached, used to spot riding the wrong way */
  furthest: number;
  /** index of the maneuver being announced; only moves forward until the next reroute */
  target: number;
  /** distance thresholds already spoken for the target */
  announced: number[];
  offCount: number;
  lastRerouteAt: number;
  finished: boolean;
}

export const initialState = (lastRerouteAt = 0): NavState => ({
  along: 0, furthest: 0, target: -1, announced: [], offCount: 0, lastRerouteAt, finished: false,
});

/** Start, "road changes name", "continue" and "exit roundabout" need no buzz on the wrist. */
const SILENT = new Set([1, 2, 3, 7, 8, 27]);
const ARRIVALS = new Set([4, 5, 6]);
const ARRIVE_M = 30;
const REROUTE_COOLDOWN_MS = 15000;
const MAX_ACCURACY_M = 80;

export interface Progress {
  state: NavState;
  events: NavEvent[];
  remainingM: number;
  next?: Maneuver;
  distanceToNext: number;
}

export function step(route: Route, vehicle: Vehicle, prev: NavState, fix: Fix): Progress {
  const cum = cumulative(route.points);
  const total = cum[cum.length - 1];
  const state: NavState = { ...prev, announced: [...prev.announced] };
  const events: NavEvent[] = [];
  const spoken = route.maneuvers
    .map((m, index) => ({ m, index, at: cum[Math.min(m.beginIndex, cum.length - 1)] }))
    .filter(({ m }) => !SILENT.has(m.type));

  const accuracy = fix.accuracy ?? 0;
  const usable = !state.finished && accuracy >= 0 && accuracy <= MAX_ACCURACY_M;

  let offRoute = false;
  if (usable) {
    const snap = snapToRoute(fix, route.points, cum, state.along);
    const limit = Math.max(35, accuracy * 1.5);
    if (snap.offset > limit) {
      offRoute = true;
    } else {
      state.along = snap.along;
      state.furthest = Math.max(state.furthest, snap.along);
      offRoute = state.furthest - snap.along > 60;
    }
    state.offCount = offRoute ? state.offCount + 1 : 0;
    if (state.offCount >= 3 && fix.timestamp - state.lastRerouteAt >= REROUTE_COOLDOWN_MS) {
      state.lastRerouteAt = fix.timestamp;
      state.offCount = 0;
      events.push({ kind: 'offRoute' });
    }
  }

  const remainingM = Math.max(0, total - state.along);
  // GPS jitter around a corner must not bring back a turn we have already passed.
  const upcoming = spoken.filter((s) => s.index >= state.target && s.at > state.along - 8);
  const next = upcoming[0] ?? spoken[spoken.length - 1];
  const distanceToNext = next ? Math.max(0, next.at - state.along) : remainingM;

  if (usable && !offRoute && next) {
    const end = route.points[route.points.length - 1];
    // Straight-line check is only trusted near the end, so a loop back past the goal is ignored.
    if (remainingM <= ARRIVE_M || (remainingM <= 80 && distanceM(fix, end) <= ARRIVE_M)) {
      state.finished = true;
      const last = spoken[spoken.length - 1];
      events.push({ kind: 'arrive', maneuver: ARRIVALS.has(last.m.type) ? last.m : next.m });
    } else {
      const thresholds = THRESHOLDS[vehicle];
      const changed = state.target !== next.index;
      if (changed) {
        state.target = next.index;
        state.announced = [];
      }
      const crossed = thresholds.filter((d) => distanceToNext <= d && !state.announced.includes(d));
      if (changed || crossed.length > 0) {
        state.announced.push(...crossed);
        const after = upcoming[1];
        const then = after && after.at - next.at <= thresholds[2] + 10 ? after.m : undefined;
        events.push({ kind: 'turn', maneuver: next.m, distance: distanceToNext, then });
      }
    }
  }

  return { state, events, remainingM, next: next?.m, distanceToNext };
}
