import { useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppDialog } from '@/components/AppDialog';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { createUserProfile } from '@/data/firebase/usersRepo';
import { t } from '@/i18n';
import { authErrorMessage } from '@/services/auth/authErrors';
import { cancelRegistration } from '@/services/auth/authService';
import { splitDisplayName } from '@/services/session/onboarding';
import { PRIVACY_POLICY_VERSION } from '@/types';
import { spacing } from '@/theme';

/** Policy text: shared by the onboarding step and the read-only Profile link. */
export function PrivacyPolicyText() {
  const sections = t('privacy.sections', { returnObjects: true });
  return (
    <View style={styles.text}>
      <Banner tone="warning" message={t('privacy.draftNotice')} />
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <AppText variant="large" bold>
            {section.title}
          </AppText>
          <AppText>{section.body}</AppText>
        </View>
      ))}
      <AppText variant="small" muted>
        {t('privacy.version', { version: PRIVACY_POLICY_VERSION })}
      </AppText>
    </View>
  );
}

/**
 * Privacy policy. In onboarding it has Aceptar / Declinar (prototype v2):
 * accepting creates users/{uid} (consent timestamp and policy version);
 * declining explains why the app cannot be used and undoes the sign-up.
 * From Profile (route PrivacyPolicy) it is read-only.
 */
export function PrivacyScreen() {
  const route = useRoute();
  const readOnly = route.name === 'PrivacyPolicy';
  const { user, registrationDraft, setRegistrationDraft, setNotice } = useSession();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);

  const accept = async () => {
    if (!user?.email) return;
    setBusy('accept');
    setError(null);
    try {
      const personal = registrationDraft ?? splitDisplayName(user.displayName);
      await createUserProfile(getFirebase().db, user.uid, {
        email: user.email,
        privacyVersion: PRIVACY_POLICY_VERSION,
        ...personal,
        ...(user.photoURL ? { photoURL: user.photoURL } : {}),
      });
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(null);
    }
  };

  const decline = async () => {
    setConfirmDecline(false);
    setBusy('decline');
    setNotice('privacyDeclined');
    setRegistrationDraft(null);
    try {
      await cancelRegistration(getFirebase().auth);
    } catch (e) {
      setNotice(null);
      setError(authErrorMessage(e));
      setBusy(null);
    }
  };

  return (
    <Screen testID="screen-privacy">
      {readOnly ? null : <Logo />}
      <AppText variant="title" center>
        {t('privacy.title')}
      </AppText>
      <PrivacyPolicyText />
      {error ? <Banner tone="error" message={error} /> : null}
      {readOnly ? null : (
        <View style={styles.actions}>
          <Button
            title={t('privacy.accept')}
            onPress={() => void accept()}
            loading={busy === 'accept'}
            disabled={busy !== null}
            testID="btn-privacy-accept"
          />
          <Button
            title={t('privacy.decline')}
            variant="secondary"
            onPress={() => setConfirmDecline(true)}
            loading={busy === 'decline'}
            disabled={busy !== null}
            testID="btn-privacy-decline"
          />
        </View>
      )}
      <AppDialog
        visible={confirmDecline}
        title={t('privacy.declineTitle')}
        message={t('privacy.declineText')}
        onRequestClose={() => setConfirmDecline(false)}
        testID="dialog-decline"
        actions={
          <>
            <Button
              title={t('privacy.keepReading')}
              onPress={() => setConfirmDecline(false)}
              testID="btn-keep-reading"
            />
            <Button
              title={t('privacy.declineConfirm')}
              variant="secondary"
              onPress={() => void decline()}
              testID="btn-decline-confirm"
            />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { gap: spacing.md },
  section: { gap: spacing.xs },
  actions: { gap: spacing.sm, marginTop: spacing.md },
});
