import { actionText, arrow, formatDistance, formatDuration, instructionText, stripAccents } from '../src/core/format';
import { cumulative, decodePolyline, distanceM, snapToRoute } from '../src/core/geo';
import { strings } from '../src/core/i18n';
import { parseCoordinates } from '../src/core/places';
import { AppError, buildRequest, errorFor, parseRoute } from '../src/core/valhalla';
import { at, encodePolyline, ROUTE, valhallaBody } from './fixtures';

test('distance between two points', () => {
  expect(distanceM(at(0, 0), at(100, 0))).toBeCloseTo(100, 0);
  expect(distanceM(at(0, 0), at(0, 100))).toBeCloseTo(100, 0);
});

test("decodes Google's published polyline example", () => {
  expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5)).toEqual([
    { lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 },
  ]);
});

test('polyline6 round trip and truncated input', () => {
  const decoded = decodePolyline(encodePolyline(ROUTE.points));
  expect(decoded).toHaveLength(ROUTE.points.length);
  decoded.forEach((p, i) => expect(distanceM(p, ROUTE.points[i])).toBeLessThan(0.2));
  expect(() => decodePolyline('_p~iF~ps|')).toThrow();
});

test('snapping does not jump to the return leg of an out-and-back road', () => {
  const points = [at(0, 0), at(500, 0), at(500, 8), at(0, 8)];
  const cum = cumulative(points);
  // Slightly closer to the return leg, but we have only ridden 100 m.
  expect(snapToRoute(at(100, 5), points, cum, 90).along).toBeCloseTo(100, 0);
});

test.each([
  [4, 'vi', '10 m'], [47, 'vi', '50 m'], [96, 'vi', '100 m'], [480, 'en', '500 m'],
  [990, 'en', '1.0 km'], [1540, 'vi', '1,5 km'], [1540, 'en', '1.5 km'], [23400, 'vi', '23 km'],
] as const)('formatDistance(%d, %s) = %s', (m, lang, text) => expect(formatDistance(m, lang)).toBe(text));

test('durations', () => {
  expect(formatDuration(20, 'vi')).toBe('1 phút');
  expect(formatDuration(3600, 'en')).toBe('1 h');
  expect(formatDuration(5400, 'vi')).toBe('1 giờ 30 phút');
});

test('instructions in both languages', () => {
  const turn = { type: 15, street: 'Lê Lợi', beginIndex: 0 };
  expect(instructionText(turn, 'vi')).toBe('Rẽ trái vào Lê Lợi');
  expect(instructionText(turn, 'en')).toBe('Turn left onto Lê Lợi');
  expect(actionText({ type: 26, street: '', beginIndex: 0, roundaboutExit: 3 }, 'vi')).toBe('Vào vòng xuyến, lối ra 3');
  expect(instructionText({ type: 6, street: 'X', beginIndex: 0 }, 'en')).toBe('Destination on the left');
  expect(instructionText({ type: 22, street: 'CMT8', beginIndex: 0 }, 'vi')).toBe('Đi thẳng trên CMT8');
  expect(arrow(10, 'unicode')).toBe('➡');
  expect(arrow(10, 'ascii')).toBe('>>');
  expect(arrow(999, 'ascii')).toBe('^');
});

test('strips every Vietnamese accent', () => {
  expect(stripAccents('Đường Nguyễn Thị Minh Khai, rẽ phải ở ngã tư Ỷ Ủ Ợ')).toBe(
    'Duong Nguyen Thi Minh Khai, re phai o nga tu Y U O');
});

test('both languages define the same, non-empty strings', () => {
  expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.vi).sort());
  for (const value of [...Object.values(strings.en), ...Object.values(strings.vi)]) expect(value.trim()).not.toBe('');
});

test.each([
  ['10.7769, 106.7009', 10.7769, 106.7009],
  ['10.7769 106.7009', 10.7769, 106.7009],
  ['-33.86,151.2', -33.86, 151.2],
  ['https://www.google.com/maps/@10.77,106.69,17z', 10.77, 106.69],
  ['https://www.google.com/maps/place/X/@10.1,106.1,17z/data=!3d10.772!4d106.698', 10.772, 106.698],
  ['https://maps.google.com/?q=10.5,106.5', 10.5, 106.5],
])('reads coordinates from %s', (input, lat, lon) => expect(parseCoordinates(input)).toEqual({ lat, lon }));

test.each(['', '12 Lê Lợi', 'Quận 1', '91, 10', '10, 200', '227 Nguyen Van Cu', '12 34 Street'])(
  'does not treat %p as coordinates', (input) => expect(parseCoordinates(input)).toBeNull());

test('route request and response', () => {
  expect(buildRequest(at(0, 0), at(1, 1), 'motor_scooter').locations[0]).not.toHaveProperty('heading');
  expect(buildRequest(at(0, 0), at(1, 1), 'auto', -1).locations[0]).not.toHaveProperty('heading');
  expect(buildRequest(at(0, 0), at(1, 1), 'auto', 359.7).locations[0].heading).toBe(0);
  const route = parseRoute(valhallaBody(ROUTE));
  expect(route.maneuvers.map((m) => m.type)).toEqual([1, 10, 4]);
  expect(route.lengthM).toBeCloseTo(ROUTE.lengthM, 0);
  expect(() => parseRoute({})).toThrow(AppError);
});

test('a two-leg response offsets the shape indices of the second leg', () => {
  const body = valhallaBody(ROUTE);
  body.trip.legs.push(body.trip.legs[0]);
  expect(parseRoute(body).maneuvers[3].beginIndex).toBe(ROUTE.points.length);
});

test('server errors map to messages', () => {
  expect(errorFor(429, null).code).toBe('errorBusy');
  expect(errorFor(400, { error_code: 154 }).code).toBe('errorTooFar');
  expect(errorFor(400, { error_code: 171 }).code).toBe('errorNoRoute');
  expect(errorFor(503, null).code).toBe('errorNetwork');
});
