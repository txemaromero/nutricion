import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import type { RootStackScreenProps } from '@/app/navigation/types';
import { queryKeys } from '@/app/queryClient';
import { AllergenPicker } from '@/components/AllergenPicker';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { CheckboxRow } from '@/components/CheckboxRow';
import { NutriScoreBadge } from '@/components/NutriScoreBadge';
import { ProductImage } from '@/components/ProductImage';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { getFirebase } from '@/data/firebase/firebase';
import { recordScan } from '@/data/firebase/historyRepo';
import { callRegisterProduct } from '@/data/firebase/registerFunction';
import { productPhotoPath } from '@/data/firebase/storageRepo';
import { OffError } from '@/data/off/offClient';
import { buildUserProduct } from '@/domain/product/userProduct';
import { SEED_CATALOG, useCatalog } from '@/hooks/useCatalog';
import { reportBackgroundError } from '@/hooks/useProduct';
import { t } from '@/i18n';
import {
  PhotoPermissionError,
  pickPhoto,
  prepareForUpload,
  uploadPhoto,
  type PhotoSource,
  type PickedPhoto,
} from '@/services/photoService';
import { evaluateScan, type LookupResult } from '@/services/scanService';
import { colors, radius, spacing } from '@/theme';
import type { ProductCategory } from '@/types';
import {
  EMPTY_PRODUCT_FORM,
  formToUserProduct,
  registerProductSchema,
  type RegisterProductForm,
} from '@/utils/productForm';

const CATEGORY_OPTIONS = (['general', 'beverage', 'cheese', 'fat'] as ProductCategory[]).map(
  (value) => ({ value, label: t(`registerProduct.types.${value}`) }),
);

type NumberField = keyof Pick<
  RegisterProductForm,
  | 'energyKcal'
  | 'energyKj'
  | 'fat'
  | 'saturatedFat'
  | 'carbohydrates'
  | 'sugars'
  | 'salt'
  | 'fiber'
  | 'proteins'
  | 'fruitsVegLegumes'
>;
const NUMBER_FIELDS: NumberField[] = [
  'energyKcal',
  'energyKj',
  'fat',
  'saturatedFat',
  'carbohydrates',
  'sugars',
  'salt',
  'fiber',
  'proteins',
  'fruitsVegLegumes',
];

/** Live Nutri-Score while the user types (always "calculated by the app"). */
function NutriScorePreview({
  control,
  barcode,
}: {
  control: Control<RegisterProductForm>;
  barcode: string;
}) {
  const values = useWatch({ control }) as RegisterProductForm;
  const nutriScore = useMemo(
    () =>
      buildUserProduct(formToUserProduct(barcode, { ...values, name: values.name || 'x' }))
        .nutriScore,
    [values, barcode],
  );
  return (
    <View style={styles.preview} testID="nutriscore-preview">
      <AppText bold>{t('registerProduct.preview')}</AppText>
      <NutriScoreBadge nutriScore={nutriScore} />
    </View>
  );
}

/** Why a registration failed, in words for the user. */
function registerErrorMessage(error: unknown): string {
  // Without a connection the function cannot be reached at all.
  if (error instanceof OffError && error.kind !== 'network') return t('registerProduct.checkError');
  return t('registerProduct.saveError');
}

/**
 * Registrar producto (RF-5). The `registerProduct` function saves it in
 * products/{barcode} with source "user", after checking that Open Food Facts
 * does not know it (D-28); if the barcode had a product already, that one is
 * shown instead.
 */
export function RegisterProductScreen({
  route,
  navigation,
}: RootStackScreenProps<'RegisterProduct'>) {
  const { barcode } = route.params;
  const user = useCurrentUser();
  const { profile } = useSession();
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const queryClient = useQueryClient();
  const schema = useMemo(() => registerProductSchema(), []);
  const { control, handleSubmit, formState } = useForm<RegisterProductForm>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_PRODUCT_FORM,
  });
  const category = useWatch({ control, name: 'category' });
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = formState.errors;

  const choosePhoto = async (source: PhotoSource) => {
    setPhotoMessage(null);
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(picked);
    } catch (e) {
      setPhotoMessage(
        e instanceof PhotoPermissionError ? t('registerProduct.cameraDenied') : t('errors.generic'),
      );
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    const { db, storage, functions } = getFirebase();
    let imageUrl: string | undefined;
    if (photo) {
      try {
        imageUrl = await uploadPhoto(
          storage,
          productPhotoPath(barcode),
          await prepareForUpload(photo),
        );
      } catch (e) {
        reportBackgroundError(e);
        setError(t('registerProduct.photoError'));
        setBusy(false);
        return;
      }
    }
    try {
      const response = await callRegisterProduct(
        functions,
        formToUserProduct(barcode, values, imageUrl),
      );
      // An existing product keeps the source the scanner would have shown.
      const result: NonNullable<LookupResult> = {
        product: response.product,
        source: response.status === 'created' ? 'user' : response.source,
      };
      queryClient.setQueryData(queryKeys.product(barcode), result);
      const scan = evaluateScan(result, profile?.conditionIds ?? [], catalog.rules);
      void recordScan(db, user.uid, scan.history)
        .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.history(user.uid) }))
        .catch(reportBackgroundError);
      navigation.replace('ProductDetail', {
        barcode,
        ...(response.status === 'exists' && { alreadyRegistered: true }),
      });
    } catch (e) {
      reportBackgroundError(e);
      setError(registerErrorMessage(e));
      setBusy(false);
    }
  });

  const textField = (
    name: 'name' | 'brand' | 'quantity' | 'ingredientsText',
    label: string,
    extra: Partial<React.ComponentProps<typeof TextField>> = {},
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          label={label}
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={errors[name]?.message}
          testID={`input-${name}`}
          {...extra}
        />
      )}
    />
  );

  return (
    <Screen testID="screen-register-product">
      <AppText variant="title" center>
        {t('registerProduct.title')}
      </AppText>
      <Banner tone="info" message={t('scan.notFound')} />
      <AppText>{t('registerProduct.intro')}</AppText>
      <TextField label={t('registerProduct.barcode')} value={barcode} editable={false} />

      <AppText variant="subtitle">{t('registerProduct.basics')}</AppText>
      {textField('name', t('registerProduct.name'))}
      {textField('brand', t('registerProduct.brand'))}
      {textField('quantity', t('registerProduct.quantity'))}

      <AppText bold>{t('registerProduct.photo')}</AppText>
      {photo ? (
        <View style={styles.photo} accessible accessibilityLabel={t('registerProduct.photoA11y')}>
          <ProductImage uri={photo.uri} size={160} />
          <Button
            title={t('registerProduct.removePhoto')}
            variant="link"
            onPress={() => setPhoto(null)}
            testID="btn-remove-photo"
          />
        </View>
      ) : null}
      {photoMessage ? <Banner tone="warning" message={photoMessage} /> : null}
      <View style={styles.row}>
        <Button
          title={t('registerProduct.takePhoto')}
          variant="secondary"
          icon="camera-outline"
          onPress={() => void choosePhoto('camera')}
          style={styles.half}
          testID="btn-take-photo"
        />
        <Button
          title={t('registerProduct.choosePhoto')}
          variant="secondary"
          icon="images-outline"
          onPress={() => void choosePhoto('library')}
          style={styles.half}
          testID="btn-choose-photo"
        />
      </View>

      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <RadioGroup
            label={t('registerProduct.type')}
            options={CATEGORY_OPTIONS}
            value={field.value}
            onChange={field.onChange}
            testID="radio-category"
          />
        )}
      />
      {category === 'beverage' ? (
        <Controller
          control={control}
          name="sweeteners"
          render={({ field }) => (
            <CheckboxRow
              label={t('registerProduct.sweeteners')}
              checked={field.value}
              onToggle={() => field.onChange(!field.value)}
              testID="check-sweeteners"
            />
          )}
        />
      ) : null}

      {textField('ingredientsText', t('registerProduct.ingredients'), {
        hint: t('registerProduct.ingredientsHint'),
        multiline: true,
        numberOfLines: 4,
      })}

      <AppText variant="subtitle">{t('registerProduct.allergens')}</AppText>
      <Controller
        control={control}
        name="allergens"
        render={({ field }) => (
          <AllergenPicker value={field.value} onChange={field.onChange} prefix="allergen" />
        )}
      />
      <AppText variant="subtitle">{t('registerProduct.traces')}</AppText>
      <Controller
        control={control}
        name="traces"
        render={({ field }) => (
          <AllergenPicker value={field.value} onChange={field.onChange} prefix="trace" />
        )}
      />

      <AppText variant="subtitle">{t('registerProduct.labels')}</AppText>
      <Controller
        control={control}
        name="noGluten"
        render={({ field }) => (
          <CheckboxRow
            label={t('registerProduct.noGluten')}
            checked={field.value}
            onToggle={() => field.onChange(!field.value)}
            testID="check-no-gluten"
          />
        )}
      />
      <Controller
        control={control}
        name="noLactose"
        render={({ field }) => (
          <CheckboxRow
            label={t('registerProduct.noLactose')}
            checked={field.value}
            onToggle={() => field.onChange(!field.value)}
            testID="check-no-lactose"
          />
        )}
      />

      <AppText variant="subtitle">{t('registerProduct.nutrition')}</AppText>
      <AppText variant="small" muted>
        {t('registerProduct.energyHint')}
      </AppText>
      {NUMBER_FIELDS.map((name) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <TextField
              label={t(`registerProduct.${name}`)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors[name]?.message}
              keyboardType="decimal-pad"
              testID={`input-${name}`}
            />
          )}
        />
      ))}

      <NutriScorePreview control={control} barcode={barcode} />

      {error ? <Banner tone="error" message={error} testID="register-product-error" /> : null}
      <Button
        title={busy ? t('registerProduct.saving') : t('registerProduct.save')}
        onPress={() => void onSubmit()}
        loading={busy}
        testID="btn-save-product"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { flexGrow: 1, flexBasis: 160, alignSelf: 'auto' },
  preview: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
});
