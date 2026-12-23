import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser } from '@/contexts/SessionContext';
import { t } from '@/i18n';
import { authErrorMessage, errorCode } from '@/services/auth/authErrors';
import { requestEmailChange } from '@/services/auth/authService';
import { emailField } from '@/utils/validation';

const schema = (currentEmail: string) =>
  z.object({
    email: emailField().refine((email) => email.toLowerCase() !== currentEmail.toLowerCase(), {
      error: t('changeEmail.same'),
    }),
    password: z.string().min(1, { error: t('validation.required') }),
  });
type Form = z.infer<ReturnType<typeof schema>>;

const WRONG_PASSWORD = new Set([
  'auth/wrong-password',
  'auth/invalid-credential',
  'auth/invalid-login-credentials',
]);

/** Messages for this screen: the generic ones talk about signing in. */
function changeEmailError(error: unknown): string {
  const code = errorCode(error);
  if (code === 'auth/email-already-in-use') return t('changeEmail.inUse');
  if (code !== undefined && WRONG_PASSWORD.has(code)) return t('changeEmail.wrongPassword');
  return authErrorMessage(error);
}

/**
 * Cambiar email (D-30), for accounts with a password. Firebase sends a link
 * to the new address and changes the email only when it is opened; then the
 * user signs in again with it and the profile is updated
 * (useProfileEmailSync).
 */
export function ChangeEmailScreen() {
  const user = useCurrentUser();
  const currentEmail = user.email ?? '';
  const resolver = useMemo(() => zodResolver(schema(currentEmail)), [currentEmail]);
  const { control, handleSubmit, formState, reset } = useForm<Form>({
    resolver,
    defaultValues: { email: '', password: '' },
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const errors = formState.errors;

  const submit = handleSubmit(async (values) => {
    setBusy(true);
    setResult(null);
    try {
      await requestEmailChange(user, values.password, values.email);
      reset();
      setResult({ tone: 'success', text: t('changeEmail.sent', { email: values.email }) });
    } catch (e) {
      setResult({ tone: 'error', text: changeEmailError(e) });
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen testID="screen-change-email">
      <AppText variant="title" center>
        {t('changeEmail.title')}
      </AppText>
      <AppText>{t('changeEmail.intro')}</AppText>
      {result ? (
        <Banner tone={result.tone} message={result.text} testID="change-email-result" />
      ) : null}
      <TextField
        label={t('changeEmail.current')}
        value={currentEmail}
        editable={false}
        testID="input-current-email"
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('changeEmail.next')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            testID="input-new-email"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label={t('changeEmail.password')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            password
            autoComplete="current-password"
            testID="input-password"
          />
        )}
      />
      <Button
        title={t('changeEmail.submit')}
        onPress={() => void submit()}
        loading={busy}
        testID="btn-change-email-submit"
      />
    </Screen>
  );
}
