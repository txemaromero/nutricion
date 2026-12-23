import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { createElement, type ReactNode } from 'react';

import { testQueryClient } from '@/__testUtils__/renderWithProviders';
import { navigationRef } from '@/app/navigation/navigationRef';
import { queryKeys } from '@/app/queryClient';

import { useOpenAlertsFromNotification } from './useOpenAlertsFromNotification';

const response = (screen: string) =>
  ({ notification: { request: { content: { data: { screen } } } } }) as never;

const queryClient = testQueryClient();
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client: queryClient }, children);

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
  jest.spyOn(navigationRef, 'navigate').mockImplementation(() => undefined);
});

describe('useOpenAlertsFromNotification (D-33)', () => {
  it('opens the Alertas screen once the user is in the app, with the list refetched', async () => {
    queryClient.setQueryData(queryKeys.foodAlerts, []);
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(response('Alerts'));
    const { rerender } = await renderHook(
      ({ ready }: { ready: boolean }) => useOpenAlertsFromNotification(ready),
      { initialProps: { ready: false }, wrapper },
    );
    expect(navigationRef.navigate).not.toHaveBeenCalled();
    await rerender({ ready: true });
    expect(navigationRef.navigate).toHaveBeenCalledWith('Alerts');
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    expect(queryClient.getQueryState(queryKeys.foodAlerts)?.isInvalidated).toBe(true);
  });

  it('ignores other notifications and no notification at all', async () => {
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(response('Other'));
    await renderHook(() => useOpenAlertsFromNotification(true), { wrapper });
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(null);
    await renderHook(() => useOpenAlertsFromNotification(true), { wrapper });
    expect(navigationRef.navigate).not.toHaveBeenCalled();
  });
});
