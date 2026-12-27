import { searchPlaces } from '../src/services/geocoding';
import { fetchRoute } from '../src/services/routing';
import * as session from '../src/services/session';
import { defaultSettings, loadSettings, type Settings } from '../src/services/settings';
import { device, resetDevice, sent, store } from '../test-support/mocks';
import { at, ROUTE, valhallaBody } from './fixtures';

jest.mock('@react-native-async-storage/async-storage', () => require('../test-support/mocks').asyncStorage);
jest.mock('expo-notifications', () => require('../test-support/mocks').notifications);
jest.mock('expo-location', () => require('../test-support/mocks').location);
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'vi' }] }));

const reply = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);
const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const settings: Settings = { ...defaultSettings(), lang: 'vi' };
const location = (north: number, east: number, timestamp = Date.now()) => {
  const p = at(north, east);
  return { coords: { latitude: p.lat, longitude: p.lon, accuracy: 5, heading: 90 }, timestamp } as any;
};

beforeEach(async () => {
  await session.stop();
  resetDevice();
  fetchMock.mockReset();
});

test('routing sends a POST with a User-Agent and parses the answer', async () => {
  fetchMock.mockReturnValueOnce(reply(valhallaBody(ROUTE)));
  const route = await fetchRoute('https://example.test/', at(0, 0), at(1100, 650), 'motor_scooter');
  expect(route.maneuvers).toHaveLength(3);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe('https://example.test/route');
  expect(init.method).toBe('POST');
  expect(init.headers['User-Agent']).toContain('mibandMap');
});

test('routing failures become readable errors', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('offline'));
  await expect(fetchRoute('https://x.test', at(0, 0), at(1, 1), 'auto')).rejects.toMatchObject({ code: 'errorNetwork' });
  fetchMock.mockReturnValueOnce(reply({ error_code: 442 }, 400));
  await expect(fetchRoute('https://x.test', at(0, 0), at(1, 1), 'auto')).rejects.toMatchObject({ code: 'errorNoRoute' });
});

test('address search', async () => {
  fetchMock.mockReturnValueOnce(reply([{ lat: '10.77', lon: '106.69', display_name: 'Chợ Bến Thành' }]));
  await expect(searchPlaces('https://geo.test', 'chợ bến thành', 'vi', at(0, 0))).resolves.toEqual(
    [{ lat: 10.77, lon: 106.69, name: 'Chợ Bến Thành' }]);
  expect(fetchMock.mock.calls[0][0]).toContain('accept-language=vi');
  expect(fetchMock.mock.calls[0][0]).toContain('q=ch%E1%BB%A3%20b%E1%BA%BFn%20th%C3%A0nh');
  fetchMock.mockReturnValueOnce(reply(null, 429));
  await expect(searchPlaces('https://geo.test', 'x', 'vi')).rejects.toMatchObject({ code: 'errorBusy' });
});

test('coordinates and blank input never hit the server', async () => {
  await expect(searchPlaces('https://geo.test', '10.5, 106.5', 'en')).resolves.toHaveLength(1);
  await expect(searchPlaces('https://geo.test', '   ', 'en')).resolves.toEqual([]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('settings default to the phone language and survive bad storage', async () => {
  await expect(loadSettings()).resolves.toMatchObject({ lang: 'vi', vehicle: 'motor_scooter' });
  store.set('settings', '{broken');
  await expect(loadSettings()).resolves.toMatchObject({ lang: 'vi' });
  store.set('settings', JSON.stringify({ lang: 'en', routeServer: '  ' }));
  await expect(loadSettings()).resolves.toMatchObject({ lang: 'en', routeServer: defaultSettings().routeServer });
});

test('a whole trip through the background task buzzes each turn and then stops GPS', async () => {
  await session.start(ROUTE, settings);
  expect(device.updating).toBe(true);
  for (let n = 0; n <= 1100; n += 20) await session.handleLocationTask([location(n, 0)]);
  for (let e = 20; e <= 660; e += 20) await session.handleLocationTask([location(1100, Math.min(e, 650))]);
  expect(sent[0]).toMatchObject({ title: '➡ 1,1 km', body: 'Rẽ phải vào Lê Duẩn', sound: false });
  expect(sent.map((s) => s.title)).toContain('➡ 200 m');
  expect(sent[sent.length - 1].title).toBe('🏁 Đã đến nơi');
  expect(sent).toHaveLength(9);
  expect(session.getSnapshot().status).toBe('arrived');
  expect(device.updating).toBe(false);
  expect(store.has('session')).toBe(false);
});

test('English, ASCII arrows and no accents reach the band as configured', async () => {
  await session.start(ROUTE, { ...settings, lang: 'en', arrows: 'ascii', stripAccents: true });
  await session.handleLocationTask([location(0, 0)]);
  expect(sent[0]).toMatchObject({ title: '>> 1.1 km', body: 'Turn right onto Le Duan' });
});

test('leaving the route fetches a new one from the current position', async () => {
  await session.start(ROUTE, settings);
  fetchMock.mockReturnValue(reply(valhallaBody(ROUTE)));
  const t0 = Date.now() + 60000;
  await session.handleLocationTask([location(100, 0, t0)]);
  for (let i = 1; i <= 3; i++) await session.handleLocationTask([location(100, 200 + i, t0 + i * 1000)]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.locations[0].heading).toBe(90);
  expect(body.locations[1].lat).toBeCloseTo(at(1100, 650).lat, 5);
  expect(sent.map((s) => s.title)).toContain('Đang tìm đường mới…');
  expect(session.getSnapshot().status).toBe('navigating');
});

test('a failed reroute keeps the old route and shows why', async () => {
  await session.start(ROUTE, settings);
  fetchMock.mockRejectedValue(new TypeError('offline'));
  const t0 = Date.now() + 60000;
  for (let i = 0; i < 4; i++) await session.handleLocationTask([location(100, 200 + i, t0 + i * 1000)]);
  expect(session.getSnapshot()).toMatchObject({ status: 'navigating', error: 'errorNetwork', route: ROUTE });
  expect(device.updating).toBe(true);
});

test('Stop while a reroute is in flight does not bring the trip back', async () => {
  await session.start(ROUTE, settings);
  let finish!: () => void;
  fetchMock.mockImplementation(() => new Promise<Response>((resolve) => {
    finish = () => void reply(valhallaBody(ROUTE)).then(resolve);
  }));
  const t0 = Date.now() + 60000;
  for (let i = 0; i < 2; i++) await session.handleLocationTask([location(100, 200 + i, t0 + i * 1000)]);
  const pending = session.handleLocationTask([location(100, 203, t0 + 3000)]);
  while (!fetchMock.mock.calls.length) await new Promise((r) => setTimeout(r, 20));
  await session.stop();
  finish();
  await pending;
  expect(session.getSnapshot().status).toBe('idle');
  expect(store.has('session')).toBe(false);
});

test('if iOS relaunches the app, the saved trip is resumed', async () => {
  await session.start(ROUTE, settings);
  await session.handleLocationTask([location(0, 0)]);
  const saved = store.get('session')!;
  await jest.isolateModulesAsync(async () => {
    const fresh: typeof session = require('../src/services/session');
    const mocks = require('../test-support/mocks');
    mocks.store.set('session', saved);
    await fresh.handleLocationTask([location(920, 0)]);
    expect(fresh.getSnapshot().status).toBe('navigating');
    expect([...sent, ...mocks.sent].at(-1)?.title).toBe('➡ 200 m');
  });
});

test('a stray location task with no trip switches GPS off', async () => {
  device.updating = true;
  await session.handleLocationTask([location(0, 0)]);
  expect(device.updating).toBe(false);
});

test('simulation walks the route on a timer and is never saved', async () => {
  jest.useFakeTimers();
  await session.simulate(ROUTE, settings);
  await jest.advanceTimersByTimeAsync(200000);
  expect(session.getSnapshot().status).toBe('arrived');
  expect(sent[sent.length - 1].title).toBe('🏁 Đã đến nơi');
  expect(store.has('session')).toBe(false);
  expect(jest.getTimerCount()).toBe(0);
  jest.useRealTimers();
});

test('a trip abandoned hours ago is not resumed', async () => {
  store.set('session', JSON.stringify({ route: ROUTE, savedAt: Date.now() - 4 * 3600 * 1000 }));
  device.updating = true;
  await session.handleLocationTask([location(920, 0)]);
  expect(sent).toHaveLength(0);
  expect(device.updating).toBe(false);
  expect(store.has('session')).toBe(false);
});
