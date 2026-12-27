import * as Notifications from 'expo-notifications';
import { arrow, formatDistance, instructionText, stripAccents } from '../core/format';
import type { NavEvent } from '../core/navigator';
import { t } from '../core/i18n';
import type { Settings } from './settings';

export interface Message {
  title: string;
  body: string;
}

export function messageFor(event: Exclude<NavEvent, { kind: 'offRoute' }>, s: Settings): Message {
  const { maneuver } = event;
  if (event.kind === 'arrive') {
    return {
      title: `${arrow(maneuver.type, s.arrows)} ${t(s.lang, 'statusArrived')}`,
      body: instructionText(maneuver, s.lang),
    };
  }
  let body = instructionText(maneuver, s.lang);
  if (event.then) {
    body += `\n${s.lang === 'vi' ? 'Sau đó' : 'Then'}: ${arrow(event.then.type, s.arrows)} ${instructionText(event.then, s.lang)}`;
  }
  return { title: `${arrow(maneuver.type, s.arrows)} ${formatDistance(event.distance, s.lang)}`, body };
}

export function setupNotifications(soundEnabled: () => boolean) {
  // Without a handler iOS could play a sound; we also want the banner while the app is open,
  // because the band only receives what reaches Notification Center.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: soundEnabled(),
      shouldSetBadge: false,
    }),
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  const result = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return result.granted;
}

export async function send(message: Message, s: Settings): Promise<void> {
  const clean = (text: string) => (s.stripAccents ? stripAccents(text) : text);
  // Keep Notification Center to the latest instruction only.
  await Notifications.dismissAllNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: { title: clean(message.title), body: clean(message.body), sound: s.sound },
    trigger: null,
  });
}
