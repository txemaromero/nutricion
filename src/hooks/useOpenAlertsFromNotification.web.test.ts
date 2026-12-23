import { renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { useOpenAlertsFromNotification } from './useOpenAlertsFromNotification.web';

describe('useOpenAlertsFromNotification on web (D-33)', () => {
  it('leaves expo-notifications alone: its hook throws in the browser', async () => {
    await renderHook(() => useOpenAlertsFromNotification(true));
    expect(Notifications.useLastNotificationResponse).not.toHaveBeenCalled();
  });
});
