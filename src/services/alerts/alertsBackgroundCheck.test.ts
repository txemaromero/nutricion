import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';

import * as alertsState from '@/data/local/alertsState';
import { SEED_RULES } from '@/domain/suitability/seed';
import type { FoodAlert } from '@/types';

import {
  ALERTS_CHECK_MINUTES,
  ALERTS_TASK,
  checkForNewAlerts,
  disableAlertNotifications,
  enableAlertNotifications,
  type AlertCheckDeps,
} from './alertsBackgroundCheck';

const NOW = new Date('2026-12-17T10:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

const alert = (id: string, over: Partial<FoodAlert> = {}): FoodAlert => ({
  id,
  url: `https://www.aesan.gob.es/alertas/${id}`,
  title: `Alerta ${id}`,
  publishedAt: daysAgo(1),
  category: 'general',
  kind: 'alert',
  allergens: [],
  summary: '',
  products: [],
  fetchedAt: daysAgo(1),
  ...over,
});

function deps(over: Partial<AlertCheckDeps> = {}) {
  return {
    enabled: jest.fn(async () => true),
    profile: jest.fn(async () => ({ uid: 'u1', conditionIds: ['alergia-verduras-frutas'] })),
    rules: jest.fn(async () => SEED_RULES),
    alerts: jest.fn(async () => [
      alert('2026_90'),
      alert('2026_89', { category: 'allergy', allergens: ['en:mustard'] }),
      alert('2026_88', { category: 'allergy', allergens: ['en:milk'] }),
      alert('2026_50', { publishedAt: daysAgo(30) }),
      alert('2026_80'),
    ]),
    known: jest.fn(async () => new Set(['2026_80'])),
    notify: jest.fn(async () => undefined),
    remember: jest.fn(async () => undefined),
    now: () => NOW,
    ...over,
  };
}

describe('checkForNewAlerts (D-33)', () => {
  it("notifies the user's recent alerts that are neither notified nor seen", async () => {
    const d = deps();
    await expect(checkForNewAlerts(d)).resolves.toBe(2);
    // Not the milk one (not their allergy), the old one, nor the known one.
    const notified = (d.notify as jest.Mock).mock.calls[0]![0] as FoodAlert[];
    expect(notified.map((a) => a.id)).toEqual(['2026_90', '2026_89']);
    expect(d.remember).toHaveBeenCalledWith('u1', ['2026_90', '2026_89']);
  });

  it('does nothing with notifications off or nobody signed in', async () => {
    const off = deps({ enabled: jest.fn(async () => false) });
    await expect(checkForNewAlerts(off)).resolves.toBeNull();
    expect(off.alerts).not.toHaveBeenCalled();
    const signedOut = deps({ profile: jest.fn(async () => null) });
    await expect(checkForNewAlerts(signedOut)).resolves.toBeNull();
    expect(signedOut.notify).not.toHaveBeenCalled();
  });

  it('sends nothing when every alert is known', async () => {
    const d = deps({ known: jest.fn(async () => new Set(['2026_90', '2026_89', '2026_80'])) });
    await expect(checkForNewAlerts(d)).resolves.toBe(0);
    expect(d.notify).not.toHaveBeenCalled();
    expect(d.remember).not.toHaveBeenCalled();
  });
});

describe('enableAlertNotifications / disableAlertNotifications (D-33)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks for permission, takes the current alerts as known and schedules the check', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
      canAskAgain: true,
    } as never);
    await expect(enableAlertNotifications('u1', ['2026_90'])).resolves.toBe(true);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    expect(await alertsState.readNotifiedAlerts('u1')).toEqual(new Set(['2026_90']));
    expect(await alertsState.readAlertNotifications()).toBe(true);
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(ALERTS_TASK, {
      minimumInterval: ALERTS_CHECK_MINUTES,
    });
  });

  it('keeps everything off when the permission is denied', async () => {
    await alertsState.writeAlertNotifications(false);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
    } as never);
    await expect(enableAlertNotifications('u1', [])).resolves.toBe(false);
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(BackgroundTask.registerTaskAsync).not.toHaveBeenCalled();
    expect(await alertsState.readAlertNotifications()).toBe(false);
  });

  it('turns them off and stops the check', async () => {
    await alertsState.writeAlertNotifications(true);
    await disableAlertNotifications();
    expect(await alertsState.readAlertNotifications()).toBe(false);
    expect(BackgroundTask.unregisterTaskAsync).toHaveBeenCalledWith(ALERTS_TASK);
  });
});
