import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { FoodAlert } from '@/types';

import {
  ALERTS_CHANNEL,
  notificationBody,
  notifyNewAlerts,
  requestNotificationPermission,
} from './notifications';

const alert = (id: string, title: string, category: FoodAlert['category'] = 'general') =>
  ({ id, title, category }) as FoodAlert;

beforeEach(() => jest.clearAllMocks());

describe('food alert notifications (D-33)', () => {
  it('creates its own Android channel before asking for permission', async () => {
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      await requestNotificationPermission();
      expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
        ALERTS_CHANNEL,
        expect.objectContaining({ name: 'Alertas alimentarias', importance: 6 }),
      );
    } finally {
      Platform.OS = os;
    }
  });

  it('sends one notification that opens the Alertas screen', async () => {
    await notifyNewAlerts([alert('2026_89', 'Mostaza en noodles')]);
    await notifyNewAlerts([alert('2026_89', 'Mostaza en noodles'), alert('2026_90', 'Paté')]);
    const [single, several] = jest
      .mocked(Notifications.scheduleNotificationAsync)
      .mock.calls.map(([request]) => request.content);
    expect(single).toEqual({
      title: 'Nueva alerta alimentaria',
      body: 'Mostaza en noodles',
      data: { screen: 'Alerts' },
    });
    expect(several).toMatchObject({
      title: '2 alertas alimentarias nuevas',
      body: 'Mostaza en noodles (y 1 más)',
    });
    await notifyNewAlerts([]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('never names an allergen: the notification may show on the lock screen', async () => {
    expect(notificationBody([alert('2026_89', 'Alergia a la mostaza: noodles', 'allergy')])).toBe(
      'Ábrelas en Nutrición para ver los productos afectados.',
    );
    expect(
      notificationBody([alert('2026_90', 'Paté'), alert('2026_89', 'Mostaza', 'allergy')]),
    ).toBe('Ábrelas en Nutrición para ver los productos afectados.');
  });

  it('does not ask again when the permission is already given', async () => {
    jest
      .mocked(Notifications.getPermissionsAsync)
      .mockResolvedValueOnce({ granted: true, canAskAgain: true } as never);
    await expect(requestNotificationPermission()).resolves.toBe(true);
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
