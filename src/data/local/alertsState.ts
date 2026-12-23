import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * What this device remembers about food alerts (D-33). Kept on the phone
 * only, and removed on sign-out (clearOfflineData): which alerts concern a
 * user says something about their allergies.
 */
export const ALERTS_KEY_PREFIX = 'nutricion:alerts:';
const seenKey = (uid: string) => `${ALERTS_KEY_PREFIX}seen:${uid}`;
const notifiedKey = (uid: string) => `${ALERTS_KEY_PREFIX}notified:${uid}`;
const NOTIFY_KEY = `${ALERTS_KEY_PREFIX}notify`;

/** Ids kept per list: far more than the 50 alerts the app reads. */
const MAX_IDS = 300;

async function readIds(key: string): Promise<Set<string>> {
  try {
    const parsed: unknown = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

async function addIds(key: string, ids: readonly string[]): Promise<Set<string>> {
  const all = new Set([...(await readIds(key)), ...ids]);
  const kept = [...all].slice(-MAX_IDS);
  await AsyncStorage.setItem(key, JSON.stringify(kept));
  return new Set(kept);
}

/** Alerts the user has seen in the Alertas screen. */
export const readSeenAlerts = (uid: string) => readIds(seenKey(uid));
export const markAlertsSeen = (uid: string, ids: readonly string[]) => addIds(seenKey(uid), ids);

/** Alerts a notification was already sent for (never twice). */
export const readNotifiedAlerts = (uid: string) => readIds(notifiedKey(uid));
export const markAlertsNotified = (uid: string, ids: readonly string[]) =>
  addIds(notifiedKey(uid), ids);

/** Whether the user asked for notifications on this device. */
export async function readAlertNotifications(): Promise<boolean> {
  return (await AsyncStorage.getItem(NOTIFY_KEY)) === 'true';
}

export async function writeAlertNotifications(on: boolean): Promise<void> {
  if (on) await AsyncStorage.setItem(NOTIFY_KEY, 'true');
  else await AsyncStorage.removeItem(NOTIFY_KEY);
}
