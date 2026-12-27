import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import type { ArrowStyle, Lang, Vehicle } from '../core/types';

export interface Settings {
  lang: Lang;
  vehicle: Vehicle;
  arrows: ArrowStyle;
  stripAccents: boolean;
  sound: boolean;
  routeServer: string;
  searchServer: string;
}

export const defaultSettings = (): Settings => ({
  lang: getLocales()[0]?.languageCode === 'vi' ? 'vi' : 'en',
  vehicle: 'motor_scooter',
  arrows: 'unicode',
  stripAccents: false,
  sound: false,
  routeServer: 'https://valhalla1.openstreetmap.de',
  searchServer: 'https://nominatim.openstreetmap.org',
});

const KEY = 'settings';

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const merged: Settings = { ...defaultSettings(), ...saved };
    // An emptied server box means "go back to the default".
    merged.routeServer = merged.routeServer.trim() || defaultSettings().routeServer;
    merged.searchServer = merged.searchServer.trim() || defaultSettings().searchServer;
    return merged;
  } catch {
    return defaultSettings();
  }
}

export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEY, JSON.stringify(s));
