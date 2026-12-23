import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { navigationRef } from '@/app/navigation/navigationRef';
import { queryKeys } from '@/app/queryClient';
import { ALERTS_SCREEN } from '@/services/alerts/notifications';

/**
 * Opens the Alertas screen when the user taps a food alert notification
 * (D-33), also when the tap started the app. Waits until the user is in the
 * app (`ready`): signed in, with the policy accepted. On web it does
 * nothing (useOpenAlertsFromNotification.web.ts).
 */
export function useOpenAlertsFromNotification(ready: boolean): void {
  const response = Notifications.useLastNotificationResponse();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!ready || !response) return;
    if (response.notification.request.content.data?.screen !== ALERTS_SCREEN) return;
    if (!navigationRef.isReady()) return;
    // The list in memory may predate the alert the notification is about: it is
    // not stale yet, and the app does not refetch when it comes to the front.
    void queryClient.invalidateQueries({ queryKey: queryKeys.foodAlerts });
    navigationRef.navigate('Alerts');
    // Handled: it must not open the screen again on the next render.
    Notifications.clearLastNotificationResponse();
  }, [ready, response, queryClient]);
}
