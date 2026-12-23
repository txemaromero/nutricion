import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  markAlertsNotified,
  markAlertsSeen,
  readAlertNotifications,
  readNotifiedAlerts,
  readSeenAlerts,
  writeAlertNotifications,
} from './alertsState';
import { clearOfflineData } from './offlineCache';

beforeEach(() => AsyncStorage.clear());

describe('alertsState (D-33)', () => {
  it('remembers seen and notified alerts per user', async () => {
    await markAlertsSeen('u1', ['2026_1', '2026_2']);
    await markAlertsSeen('u1', ['2026_2', '2026_3']);
    await markAlertsNotified('u1', ['2026_9']);
    expect(await readSeenAlerts('u1')).toEqual(new Set(['2026_1', '2026_2', '2026_3']));
    expect(await readNotifiedAlerts('u1')).toEqual(new Set(['2026_9']));
    expect(await readSeenAlerts('u2')).toEqual(new Set());
  });

  it('keeps the latest 300 ids and survives a damaged value', async () => {
    await markAlertsSeen(
      'u1',
      Array.from({ length: 320 }, (_, i) => `2026_${i}`),
    );
    const seen = await readSeenAlerts('u1');
    expect(seen.size).toBe(300);
    expect(seen.has('2026_319')).toBe(true);
    expect(seen.has('2026_0')).toBe(false);
    await AsyncStorage.setItem('nutricion:alerts:seen:u1', '{roto');
    expect(await readSeenAlerts('u1')).toEqual(new Set());
  });

  it('stores the notifications choice, and forgets everything on sign-out', async () => {
    expect(await readAlertNotifications()).toBe(false);
    await writeAlertNotifications(true);
    await markAlertsSeen('u1', ['2026_1']);
    expect(await readAlertNotifications()).toBe(true);
    await clearOfflineData();
    expect(await readAlertNotifications()).toBe(false);
    expect(await readSeenAlerts('u1')).toEqual(new Set());
  });
});
