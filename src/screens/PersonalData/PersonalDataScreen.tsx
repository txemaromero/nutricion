import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Logo } from '@/components/Logo';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { updatePersonalData } from '@/data/firebase/usersRepo';
import { t } from '@/i18n';
import { authErrorMessage } from '@/services/auth/authErrors';
import { splitDisplayName } from '@/services/session/onboarding';
import { personalDataSchema, type PersonalDataForm } from '@/utils/validation';

import { GENDER_OPTIONS } from '../shared/genderOptions';

/**
 * "Datos de perfil" onboarding step. Pre-filled from the profile, the
 * registration draft or the Google account name. Email is read-only.
 */
export function PersonalDataScreen() {
  const user = useCurrentUser();
  const { profile, registrationDraft } = useSession();
  const schema = useMemo(() => personalDataSchema(), []);
  const google = splitDisplayName(user.displayName);
  const { control, handleSubmit, formState } = useForm<PersonalDataForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      nombre: profile?.nombre ?? registrationDraft?.nombre ?? google.nombre ?? '',
      apellidos: profile?.apellidos ?? registrationDraft?.apellidos ?? google.apellidos ?? '',
      fechaNacimiento: profile?.fechaNacimiento ?? registrationDraft?.fechaNacimiento,
      genero: profile?.genero ?? registrationDraft?.genero,
    },
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    try {
      await updatePersonalData(getFirebase().db, user.uid, values);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  });

  return (
    <Screen testID="screen-personal-data">
      <Logo />
      <AppText variant="title" center>
        {t('personalData.title')}
      </AppText>
      <AppText center>{t('personalData.intro')}</AppText>
      {error ? <Banner tone="error" message={error} /> : null}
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
            testID="input-apellidos"
          />
        )}
      />
      <TextField label={t('register.email')} value={user.email ?? ''} editable={false} />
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
        title={t('personalData.submit')}
        onPress={() => void onSubmit()}
        loading={busy}
        testID="btn-personal-data"
      />
    </Screen>
  );
}
