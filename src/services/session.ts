import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { cumulative, pointAt } from '../core/geo';
import { t, type Key } from '../core/i18n';
import { initialState, step, type NavState } from '../core/navigator';
import type { Fix, Maneuver, Route } from '../core/types';
import { AppError } from '../core/valhalla';
import { messageFor, send } from './notify';
import { fetchRoute } from './routing';
import type { Settings } from './settings';

export const LOCATION_TASK = 'mibandmap-location';
const KEY = 'session';
const SIM_SPEED = { motor_scooter: 12, auto: 14, bicycle: 6, pedestrian: 3 };

export interface Snapshot {
  status: 'idle' | 'navigating' | 'simulating' | 'rerouting' | 'arrived';
  route?: Route;
  position?: Fix;
  next?: Maneuver;
  distanceToNext: number;
  remainingM: number;
  error?: Key;
}

interface Active {
  route: Route;
  state: NavState;
  settings: Settings;
  simulated: boolean;
  savedAt?: number;
}
/** A saved trip older than this was abandoned; resuming it would buzz the band out of nowhere. */
const STALE_MS = 3 * 60 * 60 * 1000;

const IDLE: Snapshot = { status: 'idle', distanceToNext: 0, remainingM: 0 };
let active: Active | null = null;
let snapshot: Snapshot = IDLE;
let timer: ReturnType<typeof setInterval> | undefined;
/** Bumped on every start/stop so work begun for an old trip is discarded. */
let generation = 0;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<(s: Snapshot) => void>();

export const getSnapshot = () => snapshot;
export function subscribe(listener: (s: Snapshot) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((l) => l(next));
}

async function persist() {
  try {
    if (active && !active.simulated) await AsyncStorage.setItem(KEY, JSON.stringify({ ...active, savedAt: Date.now() }));
    else await AsyncStorage.removeItem(KEY);
  } catch {
    // Losing the backup copy only matters if iOS kills the app; keep navigating.
  }
}

/** Lets settings changed mid-trip (language, arrows) apply to the next message. */
export function updateSettings(settings: Settings) {
  if (active) active.settings = settings;
}

async function halt() {
  clearInterval(timer);
  timer = undefined;
  active = null;
  await persist();
  try {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    }
  } catch {
    // Already stopped.
  }
}

export async function stop(): Promise<void> {
  generation++;
  await halt();
  publish(IDLE);
}

async function handleFix(fix: Fix): Promise<void> {
  const trip = active;
  const mine = generation;
  if (!trip) return;
  const result = step(trip.route, trip.settings.vehicle, trip.state, fix);
  trip.state = result.state;
  publish({
    status: trip.simulated ? 'simulating' : 'navigating',
    route: trip.route,
    position: fix,
    next: result.next,
    distanceToNext: result.distanceToNext,
    remainingM: result.remainingM,
    // A failed reroute stays on screen for as long as the rider is still off the route.
    error: result.state.offCount > 0 ? snapshot.error : undefined,
  });

  for (const event of result.events) {
    if (event.kind === 'offRoute') {
      await reroute(trip, fix, mine);
      return;
    }
    try {
      await send(messageFor(event, trip.settings), trip.settings);
    } catch {
      publish({ ...snapshot, error: 'errorNotifications' });
    }
    if (mine !== generation) return;
    if (event.kind === 'arrive') {
      await halt();
      publish({ ...snapshot, status: 'arrived', distanceToNext: 0, remainingM: 0 });
      return;
    }
  }
  await persist();
}

async function reroute(trip: Active, fix: Fix, mine: number): Promise<void> {
  publish({ ...snapshot, status: 'rerouting' });
  const lang = trip.settings.lang;
  try {
    await send({ title: t(lang, 'statusRerouting'), body: '' }, trip.settings);
    const goal = trip.route.points[trip.route.points.length - 1];
    const route = await fetchRoute(trip.settings.routeServer, fix, goal, trip.settings.vehicle, fix.heading);
    if (mine !== generation) return;
    trip.route = route;
    trip.state = initialState(fix.timestamp);
    await persist();
    publish({ ...snapshot, status: 'navigating', route });
    await handleFix(fix);
  } catch (error) {
    if (mine !== generation) return;
    // Stay on the old route; the navigator asks again after its cooldown.
    publish({ ...snapshot, status: 'navigating', error: error instanceof AppError ? error.code : 'errorNetwork' });
  }
}

/** Positions are handled one at a time, in order. */
export function onFix(fix: Fix): Promise<void> {
  queue = queue.then(() => handleFix(fix)).catch(() => undefined);
  return queue;
}

export const toFix = (l: Location.LocationObject): Fix => ({
  lat: l.coords.latitude,
  lon: l.coords.longitude,
  accuracy: l.coords.accuracy,
  heading: l.coords.heading,
  timestamp: l.timestamp,
});

export async function start(route: Route, settings: Settings): Promise<void> {
  await stop();
  active = { route, settings, state: initialState(), simulated: false };
  publish({ status: 'navigating', route, distanceToNext: 0, remainingM: route.lengthM });
  await persist();
  try {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 5,
      activityType:
        settings.vehicle === 'pedestrian'
          ? Location.ActivityType.Fitness
          : Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
    });
  } catch (error) {
    await stop();
    throw error;
  }
}

export async function simulate(route: Route, settings: Settings): Promise<void> {
  await stop();
  active = { route, settings, state: initialState(), simulated: true };
  publish({ status: 'simulating', route, distanceToNext: 0, remainingM: route.lengthM });
  const cum = cumulative(route.points);
  let along = 0;
  const tick = () => {
    const p = pointAt(route.points, cum, along);
    void onFix({ ...p, accuracy: 5, heading: null, timestamp: Date.now() });
    along = Math.min(cum[cum.length - 1], along + SIM_SPEED[settings.vehicle]);
  };
  tick();
  timer = setInterval(tick, 1000);
}

/** Called by iOS, possibly after relaunching the app in the background. */
export async function handleLocationTask(locations: Location.LocationObject[]): Promise<void> {
  if (!active) {
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    const saved = raw ? (JSON.parse(raw) as Active) : null;
    if (!saved || Date.now() - (saved.savedAt ?? 0) > STALE_MS) {
      await halt();
      return;
    }
    active = saved;
  }
  // After a gap iOS delivers a batch; only the newest position is worth a buzz.
  const latest = locations[locations.length - 1];
  if (latest) await onFix(toFix(latest));
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  await handleLocationTask(data.locations);
});
