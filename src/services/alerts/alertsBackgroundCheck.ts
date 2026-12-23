import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { listRecentAlerts } from '@/data/firebase/alertsRepo';
import { fetchCatalog } from '@/data/firebase/catalogRepo';
import { getFirebase } from '@/data/firebase/firebase';
import { getUserProfile } from '@/data/firebase/usersRepo';
import {
  markAlertsNotified,
  readAlertNotifications,
  readNotifiedAlerts,
  readSeenAlerts,
  writeAlertNotifications,
} from '@/data/local/alertsState';
import { readCachedProfile } from '@/data/local/offlineCache';
import { alertsForProfile } from '@/domain/alerts/relevance';
import { SEED_CATALOG } from '@/hooks/useCatalog';
import type { FoodAlert, Rule } from '@/types';

import { notifyNewAlerts, requestNotificationPermission } from './notifications';

/** Background task that looks for new alerts (D-33). */
export const ALERTS_TASK = 'nutricion-food-alerts';

/** Inexact: Android runs it when it suits the battery, at least this many minutes apart. */
export const ALERTS_CHECK_MINUTES = 180;

/** Older alerts never trigger a notification, only show in the app. */
const NOTIFY_MAX_AGE_DAYS = 14;

export type AlertCheckDeps = {
  enabled: () => Promise<boolean>;
  /** The signed-in user's id and conditions, or null when signed out. */
  profile: () => Promise<{ uid: string; conditionIds: string[] } | null>;
  rules: () => Promise<readonly Rule[]>;
  alerts: () => Promise<FoodAlert[]>;
  /** Alerts already notified or seen in the app. */
  known: (uid: string) => Promise<Set<string>>;
  notify: (alerts: FoodAlert[]) => Promise<void>;
  remember: (uid: string, ids: string[]) => Promise<unknown>;
  now?: () => Date;
};

/**
 * One check: notifies the user's recent alerts that are neither notified
 * nor seen yet. Returns how many it notified (null when it had nothing to
 * do: notifications off or nobody signed in).
 */
export async function checkForNewAlerts({
  enabled,
  profile,
  rules,
  alerts,
  known,
  notify,
  remember,
  now = () => new Date(),
}: AlertCheckDeps): Promise<number | null> {
  if (!(await enabled())) return null;
  const user = await profile();
  if (!user) return null;
  const since = now().getTime() - NOTIFY_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  const [all, catalogRules, done] = await Promise.all([alerts(), rules(), known(user.uid)]);
  const fresh = alertsForProfile(all, user.conditionIds, catalogRules).filter(
    (alert) => !done.has(alert.id) && alert.publishedAt.getTime() >= since,
  );
  if (fresh.length === 0) return 0;
  await notify(fresh);
  await remember(
    user.uid,
    fresh.map((a) => a.id),
  );
  return fresh.length;
}

/** The real dependencies: Firebase, the device's memory and the notifications. */
export const alertCheckDeps: AlertCheckDeps = {
  enabled: readAlertNotifications,
  profile: async () => {
    const { auth, db } = getFirebase();
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return null;
    const profile = (await readCachedProfile(user.uid)) ?? (await getUserProfile(db, user.uid));
    return { uid: user.uid, conditionIds: profile?.conditionIds ?? [] };
  },
  rules: async () => (await fetchCatalog(getFirebase().db).catch(() => SEED_CATALOG)).rules,
  alerts: () => listRecentAlerts(getFirebase().db),
  known: async (uid) =>
    new Set([...(await readNotifiedAlerts(uid)), ...(await readSeenAlerts(uid))]),
  notify: (alerts) => notifyNewAlerts(alerts),
  remember: markAlertsNotified,
};

// Defined when the JS bundle loads (index.ts), also when Android wakes the
// app in the background only to run it.
if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(ALERTS_TASK)) {
  TaskManager.defineTask(ALERTS_TASK, async () => {
    try {
      await checkForNewAlerts(alertCheckDeps);
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Turns the notifications on: asks for permission, takes the alerts shown
 * now as known (no notification for the past) and schedules the check.
 */
export async function enableAlertNotifications(
  uid: string,
  currentAlertIds: readonly string[],
): Promise<boolean> {
  if (!(await requestNotificationPermission())) return false;
  await markAlertsNotified(uid, currentAlertIds);
  await writeAlertNotifications(true);
  await BackgroundTask.registerTaskAsync(ALERTS_TASK, { minimumInterval: ALERTS_CHECK_MINUTES });
  return true;
}

export async function disableAlertNotifications(): Promise<void> {
  await writeAlertNotifications(false);
  if (await TaskManager.isTaskRegisteredAsync(ALERTS_TASK)) {
    await BackgroundTask.unregisterTaskAsync(ALERTS_TASK);
  }
}
