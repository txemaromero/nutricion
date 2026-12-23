import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AppDialog } from '@/components/AppDialog';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { getFirebase } from '@/data/firebase/firebase';
import { t } from '@/i18n';
import { authErrorMessage, errorCode, isCancellation } from '@/services/auth/authErrors';
import {
  sendPasswordReset,
  signInWithEmail,
  signInWithProvider,
} from '@/services/auth/authService';
import { availableSocialProviders } from '@/services/auth/providers';
import { colors, spacing } from '@/theme';
import { isValidEmail, loginSchema, type LoginForm } from '@/utils/validation';

type Busy = 'login' | 'social' | 'reset' | null;

/**
 * Login with Google or email/password. Password recovery is integrated here
 * (prototype v2): it reuses the email already typed and only asks for it in
 * a dialog on this same screen when the field is empty or invalid.
 */
export function LoginScreen() {
  const schema = useMemo(() => loginSchema(), []);
  const { control, handleSubmit, getValues, setValue, formState } = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotError, setForgotError] = useState<string | undefined>();
  const providers = availableSocialProviders();

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<unknown>) => {
    setBusy(kind);
    setError(null);
    setInfo(null);
    try {
      await action();
    } catch (e) {
      if (!isCancellation(e)) setError(authErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = handleSubmit((values) =>
    run('login', () => signInWithEmail(getFirebase().auth, values.email, values.password)),
  );

  const sendReset = (email: string) =>
    run('reset', async () => {
      try {
        await sendPasswordReset(getFirebase().auth, email);
      } catch (e) {
        // Do not reveal whether an account exists for this email.
        if (errorCode(e) !== 'auth/user-not-found') throw e;
      }
      setInfo(t('login.resetSent', { email: email.trim() }));
    });

  const onForgot = () => {
    const typed = getValues('email').trim();
    if (isValidEmail(typed)) {
      void sendReset(typed);
    } else {
      setForgotEmail(typed);
      setForgotError(undefined);
      setForgotOpen(true);
    }
  };

  const confirmForgot = () => {
    if (!isValidEmail(forgotEmail)) {
      setForgotError(t('validation.email'));
      return;
    }
    setForgotOpen(false);
    setValue('email', forgotEmail.trim());
    void sendReset(forgotEmail);
  };

  return (
    <Screen testID="screen-login">
      <Logo />
      <AppText variant="title" center>
        {t('login.title')}
      </AppText>

      {error ? <Banner tone="error" message={error} testID="login-error" /> : null}
      {info ? <Banner tone="success" message={info} testID="login-info" /> : null}

      {providers.map((provider) => (
        <Button
          key={provider.id}
          title={t('login.google')}
          variant="outline"
          icon="logo-google"
          loading={busy === 'social'}
          disabled={busy !== null}
          onPress={() => run('social', () => signInWithProvider(getFirebase().auth, provider.id))}
          testID={`btn-${provider.id}`}
        />
      ))}

      {providers.length > 0 ? (
        <View style={styles.separator} accessible={false}>
          <View style={styles.line} />
          <AppText muted>{t('common.or')}</AppText>
          <View style={styles.line} />
        </View>
      ) : null}

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('login.email')}
            placeholder={t('login.emailPlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={formState.errors.email?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            testID="input-email"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label={t('login.password')}
            placeholder={t('login.passwordPlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={formState.errors.password?.message}
            password
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={() => void onSubmit()}
            testID="input-password"
          />
        )}
      />

      <Button
        title={t('login.submit')}
        onPress={() => void onSubmit()}
        loading={busy === 'login'}
        disabled={busy !== null}
        testID="btn-login"
      />
      <Button
        title={t('login.forgot')}
        variant="secondary"
        onPress={onForgot}
        loading={busy === 'reset'}
        disabled={busy !== null}
        testID="btn-forgot"
      />

      <AppDialog
        visible={forgotOpen}
        title={t('login.forgotDialogTitle')}
        message={t('login.forgotDialogText')}
        onRequestClose={() => setForgotOpen(false)}
        testID="dialog-forgot"
        actions={
          <>
            <Button title={t('common.send')} onPress={confirmForgot} testID="btn-forgot-send" />
            <Button
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => setForgotOpen(false)}
            />
          </>
        }
      >
        <TextField
          label={t('login.email')}
          placeholder={t('login.emailPlaceholder')}
          value={forgotEmail}
          onChangeText={setForgotEmail}
          error={forgotError}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          testID="input-forgot-email"
        />
      </AppDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  separator: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { flex: 1, height: 1, backgroundColor: colors.divider },
});
