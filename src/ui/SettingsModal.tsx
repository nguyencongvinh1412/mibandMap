import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../core/i18n';
import { defaultSettings, type Settings } from '../services/settings';
import { Chips } from './Chips';
import { styles } from './styles';

interface Props {
  visible: boolean;
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
  onTest: () => void;
  message?: string;
}

export function SettingsModal({ visible, settings, onChange, onClose, onTest, message }: Props) {
  const lang = settings.lang;
  const [routeServer, setRouteServer] = useState(settings.routeServer);
  const [searchServer, setSearchServer] = useState(settings.searchServer);
  useEffect(() => {
    setRouteServer(settings.routeServer);
    setSearchServer(settings.searchServer);
  }, [settings.routeServer, settings.searchServer, visible]);

  const set = (patch: Partial<Settings>) => {
    // An emptied server box means "go back to the free server", and the box must show it.
    const route = routeServer.trim() || defaultSettings().routeServer;
    const search = searchServer.trim() || defaultSettings().searchServer;
    setRouteServer(route);
    setSearchServer(search);
    onChange({ ...settings, routeServer: route, searchServer: search, ...patch });
  };
  const toggle = (label: string, value: boolean, key: 'stripAccents' | 'sound') => (
    <View style={styles.row}>
      <Text style={styles.flexText}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={(v) => set({ [key]: v })} />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>{t(lang, 'settings')}</Text>
          <Text style={styles.label}>{t(lang, 'language')}</Text>
          <Chips value={lang} options={[['vi', 'Tiếng Việt'], ['en', 'English']]} onChange={(v) => set({ lang: v })} />
          <Text style={styles.label}>{t(lang, 'arrows')}</Text>
          <Chips value={settings.arrows} options={[['unicode', '⬅ ⬆ ➡'], ['ascii', '<< ^ >>']]} onChange={(v) => set({ arrows: v })} />
          {toggle(t(lang, 'stripAccents'), settings.stripAccents, 'stripAccents')}
          {toggle(t(lang, 'sound'), settings.sound, 'sound')}
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={onTest}>
            <Text style={styles.secondaryText}>{t(lang, 'testNotification')}</Text>
          </Pressable>
          {message ? <Text style={styles.error}>{message}</Text> : null}
          <Text style={styles.label}>{t(lang, 'routeServer')}</Text>
          <TextInput style={styles.input} value={routeServer} onChangeText={setRouteServer} onEndEditing={() => set({})} autoCapitalize="none" autoCorrect={false} />
          <Text style={styles.label}>{t(lang, 'searchServer')}</Text>
          <TextInput style={styles.input} value={searchServer} onChangeText={setSearchServer} onEndEditing={() => set({})} autoCapitalize="none" autoCorrect={false} />
          <Pressable accessibilityRole="button" style={styles.primary} onPress={() => { set({}); onClose(); }}>
            <Text style={styles.primaryText}>{t(lang, 'close')}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
