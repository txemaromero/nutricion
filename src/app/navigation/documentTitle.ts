import { t } from '@/i18n';

import type { MainTabParamList, RootStackParamList } from './types';

type ScreenName = Exclude<keyof RootStackParamList, 'MainTabs'> | keyof MainTabParamList;

/** Each screen's page title is its visible heading. */
const SCREEN_TITLES: Record<ScreenName, () => string> = {
  Welcome: () => t('welcome.title'),
  Login: () => t('login.title'),
  Register: () => t('register.title'),
  Privacy: () => t('privacy.title'),
  PrivacyPolicy: () => t('privacy.title'),
  PersonalData: () => t('personalData.title'),
  Conditions: () => t('conditions.title'),
  EditConditions: () => t('conditions.title'),
  Home: () => t('home.title'),
  Scan: () => t('scan.title'),
  Profile: () => t('profile.title'),
  ProductDetail: () => t('product.title'),
  History: () => t('history.title'),
  ChangePassword: () => t('changePassword.title'),
  ChangeEmail: () => t('changeEmail.title'),
  Alerts: () => t('alerts.title'),
  RegisterProduct: () => t('registerProduct.title'),
  CompleteProduct: () => t('completeData.title'),
};

/**
 * Web page title of the screen on show, e.g. "Login · Nutrición" (WCAG 2.4.2).
 * React Navigation uses the header title by default, and the screens with a
 * back button have an empty one: the page was left without a title.
 */
export function documentTitle(routeName: string | undefined): string {
  const title = routeName ? SCREEN_TITLES[routeName as ScreenName]?.() : undefined;
  return title ? t('app.pageTitle', { screen: title }) : t('app.name');
}
