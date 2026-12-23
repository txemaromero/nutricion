import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Logo } from '@/components/Logo';
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { t } from '@/i18n';
import { authErrorMessage } from '@/services/auth/authErrors';
import { registerWithEmail } from '@/services/auth/authService';
import { GENDER_OPTIONS } from '../shared/genderOptions';
import { registerSchema, type RegisterForm } from '@/utils/validation';

/**
 * Registro (prototype v2: no privacy checkbox here; the policy comes next).
 * Creating the Auth account switches the navigation to the Privacy step; the
 * personal data stays in memory until the policy is accepted.
 */
export function RegisterScreen() {
  const schema = useMemo(() => registerSchema(), []);
  const { setRegistrationDraft } = useSession();
  const { control, handleSubmit, formState } = useForm<RegisterForm>({
    resolver: zodResolver(schema),
    defaultValues: { nombre: '', apellidos: '', email: '', password: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = formState.errors;

  const onSubmit = handleSubmit(async ({ email, password, ...personal }) => {
    setBusy(true);
    setError(null);
    // Set before the account exists: the Privacy step renders as soon as it does.
    setRegistrationDraft(personal);
    try {
      await registerWithEmail(getFirebase().auth, {
        email,
        password,
        displayName: `${personal.nombre} ${personal.apellidos}`,
      });
    } catch (e) {
      setRegistrationDraft(null);
      setError(authErrorMessage(e));
      setBusy(false);
    }
  });

  return (
    <Screen testID="screen-register">
      <Logo />
      <AppText variant="title" center>
        {t('register.title')}
      </AppText>
      {error ? <Banner tone="error" message={error} testID="register-error" /> : null}

      <Controller
        control={control}
        name="nombre"
        render={({ field }) => (
          <TextField
            label={t('register.nombre')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.nombre?.message}
            autoComplete="given-name"
            textContentType="givenName"
            testID="input-nombre"
          />
        )}
      />
      <Controller
        control={control}
        name="apellidos"
        render={({ field }) => (
          <TextField
            label={t('register.apellidos')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.apellidos?.message}
            autoComplete="family-name"
            textContentType="familyName"
            testID="input-apellidos"
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('register.email')}
            placeholder={t('login.emailPlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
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
            label={t('register.password')}
            hint={t('register.passwordHint')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            password
            autoComplete="new-password"
            textContentType="newPassword"
            testID="input-password"
          />
        )}
      />
      <PasswordStrengthMeter password={password} />
      <Controller
        control={control}
        name="fechaNacimiento"
        render={({ field }) => (
          <DateField
            label={t('register.fechaNacimiento')}
            value={field.value}
            onChange={field.onChange}
            error={errors.fechaNacimiento?.message}
            testID="input-fecha"
          />
        )}
      />
      <Controller
        control={control}
        name="genero"
        render={({ field }) => (
          <RadioGroup
            label={t('register.genero')}
            options={GENDER_OPTIONS}
            value={field.value}
            onChange={field.onChange}
            error={errors.genero?.message}
            testID="radio-genero"
          />
        )}
      />

      <Button
        title={t('register.submit')}
        onPress={() => void onSubmit()}
        loading={busy}
        testID="btn-register"
      />
    </Screen>
  );
}
