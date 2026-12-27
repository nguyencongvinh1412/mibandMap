/** In-memory stand-ins for the native modules, shared by the service and UI tests. */
export const store = new Map<string, string>();
export const sent: { title: string; body: string; sound: boolean }[] = [];
export const device = {
  foreground: true,
  background: true,
  notifications: true,
  updating: false,
  position: { latitude: 10.772, longitude: 106.698 },
};
export function resetDevice() {
  store.clear();
  sent.length = 0;
  Object.assign(device, { foreground: true, background: true, notifications: true, updating: false });
}

export const asyncStorage = {
  __esModule: true,
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
  },
};

export const notifications = {
  setNotificationHandler: jest.fn(),
  requestPermissionsAsync: async () => ({ granted: device.notifications }),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async ({ content }: any) => {
    sent.push(content);
    return 'id';
  }),
};

const fix = () => ({ coords: { ...device.position, accuracy: 5, heading: -1 }, timestamp: Date.now() });
export const location = {
  Accuracy: { High: 4, BestForNavigation: 6 },
  ActivityType: { Fitness: 3, AutomotiveNavigation: 2 },
  requestForegroundPermissionsAsync: async () => ({ granted: device.foreground }),
  requestBackgroundPermissionsAsync: async () => ({ granted: device.background }),
  getCurrentPositionAsync: async () => fix(),
  getLastKnownPositionAsync: async () => null,
  startLocationUpdatesAsync: jest.fn(async () => void (device.updating = true)),
  hasStartedLocationUpdatesAsync: async () => device.updating,
  stopLocationUpdatesAsync: jest.fn(async () => void (device.updating = false)),
};
