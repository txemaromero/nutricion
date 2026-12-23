import { HeaderBackButton } from '@react-navigation/elements';
import { useNavigation } from '@react-navigation/native';
import type {
  NativeStackHeaderBackProps,
  NativeStackNavigationOptions,
} from '@react-navigation/native-stack';
import { Platform } from 'react-native';

import { t } from '@/i18n';
import { colors, fontSize } from '@/theme';

/**
 * Web: React Navigation names its back button "<label>, back", half in
 * English, and does not let us change it. The same button, named "Volver".
 * On Android the native header keeps its own button.
 */
export function WebBackButton({ canGoBack, ...props }: NativeStackHeaderBackProps) {
  const navigation = useNavigation();
  if (!canGoBack) return null;
  return (
    <HeaderBackButton
      {...props}
      accessibilityLabel={t('common.back')}
      onPress={() => navigation.goBack()}
    />
  );
}

/** Header of the screens reached from another one: only a back button. */
export const withBackHeader: NativeStackNavigationOptions = {
  headerShown: true,
  title: '',
  headerBackTitle: t('common.back'),
  headerTintColor: colors.primary,
  headerShadowVisible: false,
  headerBackTitleStyle: { fontSize: fontSize.body },
  ...(Platform.OS === 'web' ? { headerLeft: (props) => <WebBackButton {...props} /> } : {}),
};
