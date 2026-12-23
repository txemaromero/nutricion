/**
 * Web: food alert notifications only exist on the phone (D-33), and
 * expo-notifications has no last-response API in the browser: calling its
 * hook there throws and takes the whole app down.
 */
export function useOpenAlertsFromNotification(_ready: boolean): void {}
