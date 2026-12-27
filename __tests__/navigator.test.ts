import { cumulative, pointAt } from '../src/core/geo';
import { initialState, step, type NavEvent, type NavState } from '../src/core/navigator';
import type { Fix, Route, Vehicle } from '../src/core/types';
import { at, M_LAT, M_LON, ROUTE } from './fixtures';

let clock = 0;
const fix = (p: { lat: number; lon: number }, accuracy = 5): Fix => ({ ...p, accuracy, timestamp: (clock += 1000) });

function ride(route: Route, fixes: Fix[], vehicle: Vehicle = 'motor_scooter', state: NavState = initialState()) {
  const events: (NavEvent & { along: number })[] = [];
  for (const f of fixes) {
    const r = step(route, vehicle, state, f);
    state = r.state;
    events.push(...r.events.map((e) => ({ ...e, along: state.along })));
  }
  return { events, state };
}

/** Seeded noise so that a failure can be reproduced. */
function random(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function drive(route: Route, speed: number, noise: number, seed = 1) {
  const cum = cumulative(route.points);
  const total = cum[cum.length - 1];
  const r = random(seed);
  const fixes: Fix[] = [];
  for (let d = 0; d < total + speed; d += speed) {
    const p = pointAt(route.points, cum, Math.min(d, total));
    fixes.push(fix({ lat: p.lat + ((r() * 2 - 1) * noise) / M_LAT, lon: p.lon + ((r() * 2 - 1) * noise) / M_LON }, noise || 5));
  }
  return fixes;
}

test('a clean ride announces each turn at the right distances, then arrives once', () => {
  const { events, state } = ride(ROUTE, drive(ROUTE, 10, 0));
  const turns = events.filter((e) => e.kind === 'turn');
  expect(turns.map((e) => e.maneuver.type)).toEqual([10, 10, 10, 10, 4, 4, 4, 4]);
  // With a fix every 10 m, an alert comes at its threshold or one fix after it.
  [1100, 500, 200, 50, 650, 500, 200, 50].forEach((expected, i) => {
    expect(turns[i].distance).toBeLessThanOrEqual(expected + 15);
    expect(turns[i].distance).toBeGreaterThan(expected - 15);
  });
  expect(events.filter((e) => e.kind === 'arrive')).toHaveLength(1);
  expect(events.filter((e) => e.kind === 'offRoute')).toHaveLength(0);
  expect(state.finished).toBe(true);
});

test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
  'noisy city GPS (±20 m, seed %d): no false reroute, no repeated alert, one arrival', (seed) => {
    const { events } = ride(ROUTE, drive(ROUTE, 8, 20, seed));
    expect(events.filter((e) => e.kind === 'offRoute')).toHaveLength(0);
    expect(events.filter((e) => e.kind === 'arrive')).toHaveLength(1);
    const count = events.filter((e) => e.kind === 'turn' && e.maneuver.type === 10).length;
    expect(count).toBeGreaterThanOrEqual(3);
    expect(count).toBeLessThanOrEqual(4);
  });

test.each(['motor_scooter', 'auto', 'bicycle', 'pedestrian'] as const)('%s reaches the destination', (vehicle) => {
  const speed = { motor_scooter: 12, auto: 25, bicycle: 5, pedestrian: 1.4 }[vehicle];
  const { events } = ride(ROUTE, drive(ROUTE, speed, 0), vehicle);
  expect(events.filter((e) => e.kind === 'arrive')).toHaveLength(1);
});

test('a GPS gap that skips several thresholds gives one alert, not three', () => {
  const { state } = ride(ROUTE, [fix(at(0, 0))]);
  const { events } = ride(ROUTE, [fix(at(1070, 0))], 'motor_scooter', state);
  expect(events).toHaveLength(1);
});

test('leaving the route asks for a new one after three fixes, then respects the cooldown', () => {
  const start = ride(ROUTE, drive(ROUTE, 10, 0).slice(0, 30)).state;
  const away = [fix(at(300, 80)), fix(at(310, 90))];
  const two = ride(ROUTE, away, 'motor_scooter', start);
  expect(two.events).toHaveLength(0);
  const third = ride(ROUTE, [fix(at(320, 100))], 'motor_scooter', two.state);
  expect(third.events.map((e) => e.kind)).toEqual(['offRoute']);
  const more = ride(ROUTE, [1, 2, 3, 4, 5].map((i) => fix(at(320, 100 + i * 10))), 'motor_scooter', third.state);
  expect(more.events).toHaveLength(0);
  clock += 20000;
  const later = ride(ROUTE, [fix(at(320, 200)), fix(at(320, 210)), fix(at(320, 220))], 'motor_scooter', more.state);
  expect(later.events.map((e) => e.kind)).toContain('offRoute');
});

test('riding back the wrong way triggers a reroute', () => {
  const start = ride(ROUTE, drive(ROUTE, 10, 0).slice(0, 50)).state;
  const back = Array.from({ length: 15 }, (_, i) => fix(at(490 - i * 10, 0)));
  expect(ride(ROUTE, back, 'motor_scooter', start).events.map((e) => e.kind)).toContain('offRoute');
});

test('very inaccurate fixes are ignored', () => {
  const start = ride(ROUTE, [fix(at(0, 0))]).state;
  const bad = ride(ROUTE, [1, 2, 3, 4].map(() => fix(at(1090, 0), 500)), 'motor_scooter', start);
  expect(bad.events).toHaveLength(0);
  expect(bad.state.along).toBeLessThan(5);
});

test('a loop that ends where it began does not "arrive" at the start', () => {
  const points = [at(0, 0), at(300, 0), at(300, 300), at(0, 300), at(0, 5)];
  const loop: Route = {
    points, lengthM: 1195, timeS: 100,
    maneuvers: [
      { type: 1, street: '', beginIndex: 0 }, { type: 10, street: 'A', beginIndex: 1 },
      { type: 10, street: 'B', beginIndex: 2 }, { type: 10, street: 'C', beginIndex: 3 },
      { type: 4, street: '', beginIndex: 4 },
    ],
  };
  expect(ride(loop, [fix(at(0, 1))]).events.map((e) => e.kind)).toEqual(['turn']);
  const full = ride(loop, drive(loop, 10, 0));
  expect(full.events.filter((e) => e.kind === 'arrive')).toHaveLength(1);
  expect(full.events[full.events.length - 1].along).toBeGreaterThan(1150);
});

test('two turns close together are announced together', () => {
  const points = [at(0, 0), at(300, 0), at(300, 30), at(600, 30)];
  const route: Route = {
    points, lengthM: 630, timeS: 60,
    maneuvers: [
      { type: 10, street: 'A', beginIndex: 1 }, { type: 15, street: 'B', beginIndex: 2 },
      { type: 4, street: '', beginIndex: 3 },
    ],
  };
  const [first] = ride(route, [fix(at(0, 0))]).events;
  expect(first.kind === 'turn' && first.then?.type).toBe(15);
});
