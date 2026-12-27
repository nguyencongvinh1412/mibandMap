import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';
import * as session from '../src/services/session';
import { device, resetDevice, sent } from '../test-support/mocks';
import { ROUTE, valhallaBody } from './fixtures';

jest.mock('@react-native-async-storage/async-storage', () => require('../test-support/mocks').asyncStorage);
jest.mock('expo-notifications', () => require('../test-support/mocks').notifications);
jest.mock('expo-location', () => require('../test-support/mocks').location);
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'vi' }] }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MapView = React.forwardRef((props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ animateToRegion: jest.fn(), fitToCoordinates: jest.fn() }));
    return <View testID="map" {...props} />;
  });
  return { __esModule: true, default: MapView, Marker: () => null, Polyline: () => null };
});

const fetchMock = jest.fn(async (url: string) => ({
  ok: true,
  status: 200,
  json: async () => url.includes('/search')
    ? [{ lat: '10.78', lon: '106.70', display_name: 'Chợ Bến Thành' }]
    : valhallaBody(ROUTE),
}));
globalThis.fetch = fetchMock as unknown as typeof fetch;

beforeEach(async () => {
  await act(() => session.stop());
  resetDevice();
  fetchMock.mockClear();
});

const press = (name: string) => fireEvent.press(screen.getByText(name));
async function searchAndPick() {
  await render(<App />);
  await fireEvent.changeText(screen.getByPlaceholderText('Nhập địa chỉ, địa điểm hoặc toạ độ'), 'chợ');
  await press('Tìm');
  await waitFor(() => screen.getByText('Chợ Bến Thành'), { timeout: 4000 });
  await press('Chợ Bến Thành');
  await waitFor(() => screen.getByText('Bắt đầu'), { timeout: 4000 });
}

test('search, pick, start, stop', async () => {
  await searchAndPick();
  expect(screen.getByText('1,7 km · 4 phút')).toBeTruthy();
  await press('Bắt đầu');
  await waitFor(() => screen.getByText('Dừng'));
  expect(device.updating).toBe(true);
  await press('Dừng');
  await waitFor(() => screen.getByText('Bắt đầu'));
  expect(device.updating).toBe(false);
});

test('without notification permission the trip does not start', async () => {
  await searchAndPick();
  device.notifications = false;
  await press('Bắt đầu');
  await waitFor(() => screen.getByRole('alert'));
  expect(screen.queryByText('Dừng')).toBeNull();
});

test('without "Always" location it still starts, with a warning', async () => {
  await searchAndPick();
  device.background = false;
  await press('Bắt đầu');
  await waitFor(() => screen.getByText('Dừng'));
  expect(screen.getByText(/Luôn luôn/)).toBeTruthy();
});

test('changing vehicle asks for a new route', async () => {
  await searchAndPick();
  fetchMock.mockClear();
  await press('Đi bộ');
  await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 4000 });
  expect(JSON.parse((fetchMock.mock.calls[0] as any)[1].body).costing).toBe('pedestrian');
});

test('long-pressing the map plans a route', async () => {
  await render(<App />);
  await fireEvent(screen.getByTestId('map'), 'longPress', { nativeEvent: { coordinate: { latitude: 10.78, longitude: 106.7 } } });
  await waitFor(() => screen.getByText('Điểm đã chọn'), { timeout: 4000 });
});

test('location refused shows how to fix it', async () => {
  device.foreground = false;
  await render(<App />);
  await waitFor(() => screen.getByText(/chưa được quyền dùng vị trí/));
});

test('settings: switch to English and send a test notification', async () => {
  await render(<App />);
  await fireEvent.press(screen.getByLabelText('Cài đặt'));
  await press('English');
  await waitFor(() => screen.getByText('Send a test notification'));
  await press('Send a test notification');
  await waitFor(() => expect(sent.at(-1)).toMatchObject({ title: '⬅ 200 m', body: 'Turn left onto Le Loi Street' }));
  await press('Close');
  await waitFor(() => screen.getByText('Motorbike'));
});

test('an emptied server box falls back to the free server', async () => {
  await render(<App />);
  await fireEvent.press(screen.getByLabelText('Cài đặt'));
  const box = screen.getByDisplayValue('https://valhalla1.openstreetmap.de');
  await fireEvent.changeText(box, '  ');
  await fireEvent(box, 'endEditing');
  await waitFor(() => screen.getByDisplayValue('https://valhalla1.openstreetmap.de'));
});
