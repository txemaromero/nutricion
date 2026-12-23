import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser } from '@/contexts/SessionContext';
import { t } from '@/i18n';
import { authErrorMessage } from '@/services/auth/authErrors';
import { changePassword } from '@/services/auth/authService';
import { MIN_PASSWORD_LENGTH } from '@/utils/passwordStrength';

const schema = () =>
  z
    .object({
      current: z.string().min(1, { error: t('validation.required') }),
      next: z.string().min(MIN_PASSWORD_LENGTH, { error: t('validation.passwordMin') }),
      confirm: z.string(),
    })
    .refine((v) => v.next === v.confirm, {
      path: ['confirm'],
      error: t('changePassword.mismatch'),
    });
type Form = z.infer<ReturnType<typeof schema>>;

/** Email accounts only; asks for the current password (re-authentication). */
export function ChangePasswordScreen() {
  const user = useCurrentUser();
  const resolver = useMemo(() => zodResolver(schema()), []);
  const { control, handleSubmit, formState, reset } = useForm<Form>({
    resolver,
    defaultValues: { current: '', next: '', confirm: '' },
  });
  const next = useWatch({ control, name: 'next' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const errors = formState.errors;

  const submit = handleSubmit(async (values) => {
    setBusy(true);
    setResult(null);
    try {
      await changePassword(user, values.current, values.next);
      reset();
      setResult({ tone: 'success', text: t('changePassword.done') });
    } catch (e) {
      setResult({ tone: 'error', text: authErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  });

  const field = (
    name: keyof Form,
    label: string,
    autoComplete: 'current-password' | 'new-password',
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: f }) => (
        <TextField
          label={label}
          value={f.value}
          onChangeText={f.onChange}
          onBlur={f.onBlur}
          error={errors[name]?.message}
          password
          autoComplete={autoComplete}
          testID={`input-${name}`}
        />
      )}
    />
  );

  return (
    <Screen testID="screen-change-password">
      <AppText variant="title" center>
        {t('changePassword.title')}
      </AppText>
      {result ? (
        <Banner tone={result.tone} message={result.text} testID="change-password-result" />
      ) : null}
      {field('current', t('changePassword.current'), 'current-password')}
      {field('next', t('changePassword.next'), 'new-password')}
      <PasswordStrengthMeter password={next} />
      {field('confirm', t('changePassword.confirm'), 'new-password')}
      <Button
        title={t('changePassword.submit')}
        onPress={() => void submit()}
        loading={busy}
        testID="btn-change-password-submit"
      />
    </Screen>
  );
}
