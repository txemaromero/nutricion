import { t } from '@/i18n';

/** Firebase Auth error codes translated into clear Spanish messages. */
const MESSAGES: Record<string, () => string> = {
  'auth/invalid-email': () => t('errors.auth.invalidEmail'),
  'auth/missing-email': () => t('errors.auth.invalidEmail'),
  'auth/user-disabled': () => t('errors.auth.userDisabled'),
  'auth/user-not-found': () => t('errors.auth.invalidCredentials'),
  'auth/wrong-password': () => t('errors.auth.invalidCredentials'),
  'auth/invalid-credential': () => t('errors.auth.invalidCredentials'),
  'auth/invalid-login-credentials': () => t('errors.auth.invalidCredentials'),
  'auth/missing-password': () => t('errors.auth.missingPassword'),
  'auth/email-already-in-use': () => t('errors.auth.emailInUse'),
  'auth/weak-password': () => t('errors.auth.weakPassword'),
  'auth/too-many-requests': () => t('errors.auth.tooManyRequests'),
  'auth/network-request-failed': () => t('errors.network'),
  'auth/requires-recent-login': () => t('errors.auth.requiresRecentLogin'),
  'auth/popup-blocked': () => t('errors.auth.popupBlocked'),
  'auth/account-exists-with-different-credential': () => t('errors.auth.differentCredential'),
  'auth/operation-not-allowed': () => t('errors.auth.providerDisabled'),
  'google/play-services-unavailable': () => t('errors.auth.playServices'),
  'google/not-configured': () => t('errors.auth.googleNotConfigured'),
};

/** Errors that mean "the user closed the dialog": no message is shown. */
const CANCELLED = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/user-cancelled',
  'google/cancelled',
]);

export function errorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

export function isCancellation(error: unknown): boolean {
  const code = errorCode(error);
  return code !== undefined && CANCELLED.has(code);
}

export function authErrorMessage(error: unknown): string {
  const code = errorCode(error);
  const message = code ? MESSAGES[code] : undefined;
  return message ? message() : t('errors.generic');
}

/** Error with a Firebase-like code, for provider failures outside Firebase. */
export class AuthFlowError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'AuthFlowError';
  }
}
