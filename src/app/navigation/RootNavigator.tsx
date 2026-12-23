import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LoadingScreen } from '@/components/LoadingScreen';
import { useSession } from '@/contexts/SessionContext';
import { useOpenAlertsFromNotification } from '@/hooks/useOpenAlertsFromNotification';
import { useProfileEmailSync } from '@/hooks/useProfileEmailSync';
import { AlertsScreen } from '@/screens/Alerts/AlertsScreen';
import { ChangeEmailScreen } from '@/screens/ChangeEmail/ChangeEmailScreen';
import { ChangePasswordScreen } from '@/screens/ChangePassword/ChangePasswordScreen';
import { CompleteProductScreen } from '@/screens/CompleteProduct/CompleteProductScreen';
import { ConditionsScreen } from '@/screens/Conditions/ConditionsScreen';
import { HistoryScreen } from '@/screens/History/HistoryScreen';
import { LoginScreen } from '@/screens/Login/LoginScreen';
import { PersonalDataScreen } from '@/screens/PersonalData/PersonalDataScreen';
import { PrivacyScreen } from '@/screens/Privacy/PrivacyScreen';
import { ProductDetailScreen } from '@/screens/ProductDetail/ProductDetailScreen';
import { RegisterProductScreen } from '@/screens/RegisterProduct/RegisterProductScreen';
import { RegisterScreen } from '@/screens/Register/RegisterScreen';
import { SessionErrorScreen } from '@/screens/SessionError/SessionErrorScreen';
import { WelcomeScreen } from '@/screens/Welcome/WelcomeScreen';

import { withBackHeader } from './backHeader';
import { MainTabs } from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Navigation guards: only the screens of the current session stage exist,
 * so a signed-in user without the privacy policy accepted (or without a
 * complete profile) can never reach the app.
 */
export function RootNavigator() {
  const { stage } = useSession();
  // The profile follows the account email after a change (D-30).
  useProfileEmailSync();
  // Tapping a food alert notification opens the Alertas screen (D-33).
  useOpenAlertsFromNotification(stage === 'ready');

  if (stage === 'loading') return <LoadingScreen />;
  if (stage === 'error') return <SessionErrorScreen />;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
      {stage === 'signedOut' ? (
        <Stack.Group>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} options={withBackHeader} />
          <Stack.Screen name="Register" component={RegisterScreen} options={withBackHeader} />
        </Stack.Group>
      ) : stage === 'privacy' ? (
        <Stack.Screen name="Privacy" component={PrivacyScreen} />
      ) : stage === 'personalData' ? (
        <Stack.Screen name="PersonalData" component={PersonalDataScreen} />
      ) : stage === 'conditions' ? (
        <Stack.Screen name="Conditions" component={ConditionsScreen} />
      ) : (
        <Stack.Group>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen
            name="EditConditions"
            component={ConditionsScreen}
            options={withBackHeader}
          />
          <Stack.Screen name="PrivacyPolicy" component={PrivacyScreen} options={withBackHeader} />
          <Stack.Screen
            name="ProductDetail"
            component={ProductDetailScreen}
            options={withBackHeader}
          />
          <Stack.Screen name="History" component={HistoryScreen} options={withBackHeader} />
          <Stack.Screen
            name="ChangePassword"
            component={ChangePasswordScreen}
            options={withBackHeader}
          />
          <Stack.Screen name="ChangeEmail" component={ChangeEmailScreen} options={withBackHeader} />
          <Stack.Screen name="Alerts" component={AlertsScreen} options={withBackHeader} />
          <Stack.Screen
            name="RegisterProduct"
            component={RegisterProductScreen}
            options={withBackHeader}
          />
          <Stack.Screen
            name="CompleteProduct"
            component={CompleteProductScreen}
            options={withBackHeader}
          />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
