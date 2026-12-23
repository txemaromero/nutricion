import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { t } from '@/i18n';
import type { FoodAlert } from '@/types';

/** Android channel of the food alert notifications (D-33). */
export const ALERTS_CHANNEL = 'food-alerts';

/** What a notification carries, so tapping it opens the Alertas screen. */
export const ALERTS_SCREEN = 'Alerts';

export async function ensureAlertsChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL, {
    name: t('alerts.channelName'),
    description: t('alerts.channelDescription'),
    importance: AndroidImportance.HIGH,
  });
}

/** Asks for permission to notify (Android 13+ shows the system dialog). */
export async function requestNotificationPermission(): Promise<boolean> {
  await ensureAlertsChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * What the notification says. It may show on the lock screen, where anyone
 * can read it, and Android does not let the app hide a channel's content
 * there (the user decides). So it never names an allergen: an allergy alert
 * would tell others what the user is allergic to. General alerts go to
 * everyone and show their title.
 */
export function notificationBody(alerts: readonly FoodAlert[]): string {
  const [first] = alerts;
  if (!first || alerts.some((alert) => alert.category !== 'general')) {
    return t('alerts.notificationPrivate');
  }
  return alerts.length === 1
    ? first.title
    : t('alerts.notificationMore', { title: first.title, count: alerts.length - 1 });
}

/** One notification for the new alerts, whichever their number. */
export async function notifyNewAlerts(alerts: readonly FoodAlert[]): Promise<void> {
  if (alerts.length === 0) return;
  await ensureAlertsChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: t('alerts.notificationTitle', { count: alerts.length }),
      body: notificationBody(alerts),
      data: { screen: ALERTS_SCREEN },
    },
    trigger: Platform.OS === 'android' ? { channelId: ALERTS_CHANNEL } : null,
  });
}
