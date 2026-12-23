import { StyleSheet, View } from 'react-native';

import type { RootStackScreenProps } from '@/app/navigation/types';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { useSession } from '@/contexts/SessionContext';
import { t } from '@/i18n';
import { spacing } from '@/theme';

export function WelcomeScreen({ navigation }: RootStackScreenProps<'Welcome'>) {
  const { notice, setNotice } = useSession();

  const go = (route: 'Login' | 'Register') => {
    setNotice(null);
    navigation.navigate(route);
  };

  return (
    <Screen testID="screen-welcome">
      <Logo size={96} />
      <AppText variant="display" center>
        {t('welcome.title')}
      </AppText>
      {notice === 'privacyDeclined' ? (
        <Banner tone="warning" message={t('welcome.declinedNotice')} testID="banner-declined" />
      ) : null}
      {notice === 'accountDeleted' ? (
        <Banner tone="success" message={t('welcome.deletedNotice')} testID="banner-deleted" />
      ) : null}
      <AppText variant="large" center>
        {t('welcome.intro')}
      </AppText>
      <View style={styles.block}>
        <AppText center>{t('welcome.registeredHint')}</AppText>
        <Button title={t('welcome.continue')} onPress={() => go('Login')} testID="btn-go-login" />
      </View>
      <View style={styles.block}>
        <AppText center>{t('welcome.newUserHint')}</AppText>
        <Button
          title={t('welcome.startRegistration')}
          onPress={() => go('Register')}
          testID="btn-go-register"
        />
      </View>
      <AppText variant="small" muted center>
        {t('app.medicalDisclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm, marginTop: spacing.md },
});
