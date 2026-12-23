import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type MainTabParamList = {
  Home: undefined;
  Scan: undefined;
  Profile: undefined;
};

/**
 * One root stack; the screens that exist depend on the session stage
 * (navigation guards): signed out → Welcome/Login/Register; onboarding →
 * Privacy, PersonalData or Conditions; ready → the app.
 */
export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  Privacy: undefined;
  PersonalData: undefined;
  Conditions: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  EditConditions: undefined;
  PrivacyPolicy: undefined;
  /** alreadyRegistered: a registration found the product already known (D-28). */
  ProductDetail: { barcode: string; alreadyRegistered?: boolean };
  History: undefined;
  ChangePassword: undefined;
  ChangeEmail: undefined;
  Alerts: undefined;
  RegisterProduct: { barcode: string };
  CompleteProduct: { barcode: string };
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

export type MainTabScreenProps<T extends keyof MainTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;

declare global {
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
