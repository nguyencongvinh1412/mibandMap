import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { actionText, arrow, formatDistance, formatDuration, instructionText } from '../core/format';
import { t, type Key } from '../core/i18n';
import type { Place } from '../core/places';
import type { LatLon, Route, Vehicle } from '../core/types';
import { AppError } from '../core/valhalla';
import { searchPlaces } from '../services/geocoding';
import { requestNotificationPermission, send, setupNotifications } from '../services/notify';
import { fetchRoute } from '../services/routing';
import * as session from '../services/session';
import { defaultSettings, loadSettings, saveSettings, type Settings } from '../services/settings';
import { Chips } from './Chips';
import { SettingsModal } from './SettingsModal';
import { styles } from './styles';

let soundOn = false;
setupNotifications(() => soundOn);

const HCMC = { latitude: 10.7769, longitude: 106.7009, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const coord = (p: LatLon) => ({ latitude: p.lat, longitude: p.lon });
const codeOf = (error: unknown): Key => (error instanceof AppError ? error.code : 'errorNetwork');

async function currentPosition(): Promise<Location.LocationObject> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('errorLocationDenied');
  try {
    return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  } catch {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return last;
    throw new Error('errorNoLocation');
  }
}

export function Main() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [nav, setNav] = useState(session.getSnapshot);
  const map = useRef<MapView>(null);
  const request = useRef(0);
  const here = useRef<LatLon | undefined>(undefined);
  const lang = settings.lang;
  const moving = nav.status === 'navigating' || nav.status === 'simulating' || nav.status === 'rerouting';

  useEffect(() => session.subscribe(setNav), []);

  useEffect(() => {
    void (async () => {
      const loaded = await loadSettings();
      soundOn = loaded.sound;
      setSettings(loaded);
      try {
        const p = session.toFix(await currentPosition());
        here.current = p;
        map.current?.animateToRegion({ ...coord(p), latitudeDelta: 0.02, longitudeDelta: 0.02 });
      } catch (e) {
        setError((e as Error).message as Key);
      }
    })();
  }, []);

  const change = (draft: Settings) => {
    const fallback = defaultSettings();
    // An emptied server box means "go back to the default".
    const next = {
      ...draft,
      routeServer: draft.routeServer.trim() || fallback.routeServer,
      searchServer: draft.searchServer.trim() || fallback.searchServer,
    };
    soundOn = next.sound;
    setSettings(next);
    session.updateSettings(next);
    void saveSettings(next);
  };

  async function plan(to: Place, vehicle: Vehicle) {
    const id = ++request.current;
    if (nav.status === 'arrived') void session.stop();
    setDestination(to);
    setRoute(null);
    setPlaces(null);
    setError(null);
    setBusy(true);
    try {
      const fix = session.toFix(await currentPosition());
      here.current = fix;
      const found = await fetchRoute(settings.routeServer, fix, to, vehicle);
      if (id !== request.current) return;
      setRoute(found);
      map.current?.fitToCoordinates(found.points.map(coord), {
        edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
        animated: true,
      });
    } catch (e) {
      if (id !== request.current) return;
      const message = (e as Error).message;
      setError(e instanceof AppError ? e.code : message.startsWith('error') ? (message as Key) : 'errorNoLocation');
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  async function search() {
    if (!query.trim()) return;
    const id = ++request.current;
    setError(null);
    setPlaces(null);
    setBusy(true);
    try {
      const found = await searchPlaces(settings.searchServer, query, lang, here.current);
      if (id === request.current) setPlaces(found);
    } catch (e) {
      if (id === request.current) setError(codeOf(e));
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  async function begin(simulated: boolean) {
    if (!route) return;
    setError(null);
    try {
      if (!(await requestNotificationPermission())) return setError('errorNotifications');
      if (simulated) return await session.simulate(route, settings);
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (!foreground.granted) return setError('errorLocationDenied');
      const background = await Location.requestBackgroundPermissionsAsync().catch(() => ({ granted: false }));
      await session.start(route, settings);
      // Updates started in the foreground still run without "Always", so warn instead of refusing.
      if (!background.granted) setError('errorBackground');
    } catch {
      setError('errorNoLocation');
    }
  }

  async function testNotification() {
    setError(null);
    if (!(await requestNotificationPermission())) return setError('errorNotifications');
    await send({ title: t(lang, 'testTitle'), body: t(lang, 'testBody') }, settings);
  }

  async function finish() {
    await session.stop();
    setError(null);
  }

  const shown = nav.route ?? route;
  const problem = nav.error ?? error;

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        {!moving && (
          <View style={styles.top}>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder={t(lang, 'searchPlaceholder')}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={search}
                returnKeyType="search"
                autoCorrect={false}
              />
              <Pressable accessibilityRole="button" style={styles.primary} onPress={search}>
                <Text style={styles.primaryText}>{t(lang, 'search')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t(lang, 'settings')} style={styles.secondary} onPress={() => setShowSettings(true)}>
                <Text style={styles.secondaryText}>⚙</Text>
              </Pressable>
            </View>
            <Chips
              value={settings.vehicle}
              options={(['motor_scooter', 'auto', 'bicycle', 'pedestrian'] as const).map((v) => [v, t(lang, v)] as [Vehicle, string])}
              onChange={(vehicle) => {
                change({ ...settings, vehicle });
                if (destination) void plan(destination, vehicle);
              }}
            />
            {places && places.length === 0 && <Text style={styles.hint}>{t(lang, 'noResults')}</Text>}
            {places && places.length > 0 && (
              <FlatList
                style={styles.results}
                keyboardShouldPersistTaps="handled"
                data={places}
                keyExtractor={(p, i) => `${p.lat},${p.lon},${i}`}
                renderItem={({ item }) => (
                  <Pressable accessibilityRole="button" style={styles.result} onPress={() => plan(item, settings.vehicle)}>
                    <Text style={styles.text}>{item.name}</Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        )}

        {moving && nav.next && (
          <View style={styles.top}>
            <Text style={styles.big}>
              {arrow(nav.next.type, settings.arrows)} {formatDistance(nav.distanceToNext, lang)}
            </Text>
            <Text style={styles.text}>{nav.next.street ? instructionText(nav.next, lang) : actionText(nav.next, lang)}</Text>
          </View>
        )}

        <MapView
          ref={map}
          style={styles.map}
          initialRegion={HCMC}
          showsUserLocation
          followsUserLocation={nav.status === 'navigating'}
          onLongPress={(e) => {
            if (moving) return;
            const { latitude, longitude } = e.nativeEvent.coordinate;
            void plan({ lat: latitude, lon: longitude, name: t(lang, 'droppedPin') }, settings.vehicle);
          }}
        >
          {shown && <Polyline coordinates={shown.points.map(coord)} strokeColor="#1463d8" strokeWidth={5} />}
          {destination && <Marker coordinate={coord(destination)} title={destination.name} />}
          {nav.status === 'simulating' && nav.position && <Marker coordinate={coord(nav.position)} pinColor="green" />}
        </MapView>

        <View style={styles.bottom}>
          {problem && <Text accessibilityRole="alert" style={styles.error}>{t(lang, problem)}</Text>}
          {busy && (
            <View style={styles.row}>
              <ActivityIndicator />
              <Text style={styles.hint}>{t(lang, 'routing')}</Text>
            </View>
          )}
          {moving ? (
            <>
              <Text style={styles.text}>
                {t(lang, nav.status === 'rerouting' ? 'statusRerouting' : nav.status === 'simulating' ? 'statusSimulating' : 'statusNavigating')}
                {' · '}
                {formatDistance(nav.remainingM, lang)}
              </Text>
              {nav.status === 'simulating' && <Text style={styles.hint}>{t(lang, 'keepOpen')}</Text>}
              <Pressable accessibilityRole="button" style={[styles.primary, styles.stop]} onPress={finish}>
                <Text style={styles.primaryText}>{t(lang, 'stop')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              {nav.status === 'arrived' && <Text style={styles.heading}>🏁 {t(lang, 'statusArrived')}</Text>}
              {route && destination ? (
                <>
                  <Text numberOfLines={2} style={styles.text}>{destination.name}</Text>
                  <Text style={styles.heading}>
                    {formatDistance(route.lengthM, lang)} · {formatDuration(route.timeS, lang)}
                  </Text>
                  <View style={styles.row}>
                    <Pressable accessibilityRole="button" style={[styles.primary, styles.flex]} onPress={() => begin(false)}>
                      <Text style={styles.primaryText}>{t(lang, 'start')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" style={[styles.secondary, styles.flex]} onPress={() => begin(true)}>
                      <Text style={styles.secondaryText}>{t(lang, 'simulate')}</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                !busy && <Text style={styles.hint}>{t(lang, 'longPressHint')}</Text>
              )}
              <Text style={styles.hint}>© OpenStreetMap contributors · Valhalla (FOSSGIS)</Text>
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      <SettingsModal
        visible={showSettings}
        settings={settings}
        onChange={change}
        onClose={() => setShowSettings(false)}
        onTest={testNotification}
        message={error === 'errorNotifications' ? t(lang, error) : undefined}
      />
    </SafeAreaView>
  );
}
