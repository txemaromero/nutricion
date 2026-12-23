import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { t } from '@/i18n';
import { signOut } from '@/services/auth/authService';

/** The profile could not be read: never guess (it could overwrite data). */
export function SessionErrorScreen() {
  const { retry } = useSession();
  return (
    <Screen testID="screen-session-error">
      <Logo />
      <AppText variant="title" center>
        {t('sessionError.title')}
      </AppText>
      <Banner tone="error" message={t('sessionError.message')} />
      <Button title={t('common.retry')} onPress={retry} testID="btn-retry" />
      <Button
        title={t('profile.signOut')}
        variant="secondary"
        onPress={() => void signOut(getFirebase().auth)}
      />
    </Screen>
  );
}
