import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import type { MainTabScreenProps } from '@/app/navigation/types';
import { AppDialog } from '@/components/AppDialog';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DateField } from '@/components/DateField';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { avatarPath } from '@/data/firebase/storageRepo';
import { updatePersonalData, updatePhotoURL } from '@/data/firebase/usersRepo';
import { reportBackgroundError } from '@/hooks/useProduct';
import { t } from '@/i18n';
import { deleteAccount } from '@/services/accountService';
import { authErrorMessage, isCancellation } from '@/services/auth/authErrors';
import {
  hasPasswordProvider,
  reauthenticateWithPassword,
  reauthenticateWithProvider,
  signOut,
  socialProviderOf,
} from '@/services/auth/authService';
import {
  PhotoPermissionError,
  pickPhoto,
  prepareForUpload,
  uploadPhoto,
  type PhotoSource,
} from '@/services/photoService';
import { spacing } from '@/theme';
import { personalDataSchema, type PersonalDataForm } from '@/utils/validation';

import { GENDER_OPTIONS } from '../shared/genderOptions';

function DeleteAccountDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const user = useCurrentUser();
  const { setNotice } = useSession();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const usesPassword = hasPasswordProvider(user);
  const provider = socialProviderOf(user);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    const { db, storage } = getFirebase();
    try {
      await deleteAccount(user, { db, storage }, () =>
        usesPassword
          ? reauthenticateWithPassword(user, password)
          : reauthenticateWithProvider(user, provider ?? 'google'),
      );
      setNotice('accountDeleted');
      await signOut(getFirebase().auth).catch(() => undefined);
    } catch (e) {
      if (!isCancellation(e)) setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AppDialog
      visible={visible}
      title={t('deleteAccount.title')}
      message={t('deleteAccount.text')}
      onRequestClose={onClose}
      testID="dialog-delete-account"
      actions={
        <>
          <Button
            title={t('deleteAccount.keep')}
            onPress={onClose}
            disabled={busy}
            testID="btn-keep-account"
          />
          <Button
            title={t('deleteAccount.confirm')}
            variant="secondary"
            onPress={() => void confirm()}
            loading={busy}
            disabled={usesPassword && password.length === 0}
            testID="btn-confirm-delete"
          />
        </>
      }
    >
      {usesPassword ? (
        <TextField
          label={t('deleteAccount.passwordLabel')}
          value={password}
          onChangeText={setPassword}
          password
          autoComplete="current-password"
          testID="input-delete-password"
        />
      ) : (
        <AppText>{t('deleteAccount.googleHint')}</AppText>
      )}
      {error ? <Banner tone="error" message={error} testID="delete-error" /> : null}
    </AppDialog>
  );
}

/** Perfil (RF-7): photo, personal data and account settings. */
export function ProfileScreen({ navigation }: MainTabScreenProps<'Profile'>) {
  const user = useCurrentUser();
  const { profile } = useSession();
  const schema = useMemo(() => personalDataSchema(), []);
  const { control, handleSubmit, formState } = useForm<PersonalDataForm>({
    resolver: zodResolver(schema),
    values: {
      nombre: profile?.nombre ?? '',
      apellidos: profile?.apellidos ?? '',
      fechaNacimiento: profile?.fechaNacimiento as Date,
      genero: profile?.genero as PersonalDataForm['genero'],
    },
  });
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const [photoDialog, setPhotoDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const fullName = `${profile?.nombre ?? ''} ${profile?.apellidos ?? ''}`.trim();
  const errors = formState.errors;

  const save = handleSubmit(async (values) => {
    setBusy('save');
    setMessage(null);
    try {
      await updatePersonalData(getFirebase().db, user.uid, values);
      setMessage({ tone: 'success', text: t('profile.saved') });
    } catch (e) {
      setMessage({ tone: 'error', text: authErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  });

  const changePhoto = async (source: PhotoSource) => {
    setPhotoDialog(false);
    setMessage(null);
    try {
      const photo = await pickPhoto(source);
      if (!photo) return;
      setBusy('photo');
      const { db, storage } = getFirebase();
      const url = await uploadPhoto(storage, avatarPath(user.uid), await prepareForUpload(photo));
      // Same storage path on every change: bust the image cache.
      await updatePhotoURL(db, user.uid, `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`);
      setMessage({ tone: 'success', text: t('profile.photoSaved') });
    } catch (e) {
      if (e instanceof PhotoPermissionError) {
        setMessage({ tone: 'error', text: t('registerProduct.cameraDenied') });
      } else {
        reportBackgroundError(e);
        setMessage({ tone: 'error', text: t('profile.photoError') });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen testID="screen-profile">
      <AppText variant="title" center>
        {t('profile.title')}
      </AppText>

      <View style={styles.avatar}>
        <Avatar uri={profile?.photoURL} name={fullName || (user.email ?? '')} />
        <Button
          title={t('profile.editPhoto')}
          variant="link"
          onPress={() => setPhotoDialog(true)}
          loading={busy === 'photo'}
          testID="btn-edit-photo"
        />
      </View>

      {message ? (
        <Banner tone={message.tone} message={message.text} testID="profile-message" />
      ) : null}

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
      <TextField
        label={t('register.email')}
        value={user.email ?? ''}
        editable={false}
        hint={hasPasswordProvider(user) ? t('profile.emailChangeHint') : t('profile.emailReadOnly')}
        testID="input-email"
      />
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
        title={t('profile.save')}
        onPress={() => void save()}
        loading={busy === 'save'}
        testID="btn-save-profile"
      />

      <Card title={t('profile.settings')}>
        <Button
          title={t('profile.conditions')}
          variant="secondary"
          icon="medkit-outline"
          onPress={() => navigation.navigate('EditConditions')}
          testID="btn-edit-conditions"
        />
        {hasPasswordProvider(user) ? (
          <>
            <Button
              title={t('profile.changeEmail')}
              variant="secondary"
              icon="mail-outline"
              onPress={() => navigation.navigate('ChangeEmail')}
              testID="btn-change-email"
            />
            <Button
              title={t('profile.changePassword')}
              variant="secondary"
              icon="key-outline"
              onPress={() => navigation.navigate('ChangePassword')}
              testID="btn-change-password"
            />
          </>
        ) : null}
        <Button
          title={t('profile.privacy')}
          variant="secondary"
          icon="document-text-outline"
          onPress={() => navigation.navigate('PrivacyPolicy')}
          testID="btn-privacy-policy"
        />
        <Button
          title={t('profile.signOut')}
          variant="outline"
          icon="log-out-outline"
          onPress={() => void signOut(getFirebase().auth)}
          testID="btn-sign-out"
        />
        <Button
          title={t('profile.deleteAccount')}
          variant="outline"
          icon="trash-outline"
          onPress={() => setDeleteDialog(true)}
          testID="btn-delete-account"
        />
      </Card>

      <AppDialog
        visible={photoDialog}
        title={t('profile.photoTitle')}
        onRequestClose={() => setPhotoDialog(false)}
        testID="dialog-photo"
        actions={
          <>
            <Button
              title={t('registerProduct.takePhoto')}
              icon="camera-outline"
              onPress={() => void changePhoto('camera')}
              testID="btn-avatar-camera"
            />
            <Button
              title={t('registerProduct.choosePhoto')}
              icon="images-outline"
              variant="secondary"
              onPress={() => void changePhoto('library')}
              testID="btn-avatar-library"
            />
            <Button
              title={t('common.cancel')}
              variant="outline"
              onPress={() => setPhotoDialog(false)}
            />
          </>
        }
      />
      <DeleteAccountDialog visible={deleteDialog} onClose={() => setDeleteDialog(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', gap: spacing.xs },
});
