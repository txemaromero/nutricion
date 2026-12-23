import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { RootStackScreenProps } from '@/app/navigation/types';
import { queryKeys } from '@/app/queryClient';
import { AllergenPicker } from '@/components/AllergenPicker';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { RadioGroup } from '@/components/RadioGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { deleteCompletion, saveCompletion } from '@/data/firebase/completionsRepo';
import { getFirebase } from '@/data/firebase/firebase';
import { reevaluateHistoryEntry } from '@/data/firebase/historyRepo';
import {
  applyCompletion,
  fieldsToComplete,
  type CompletionField,
} from '@/domain/product/completion';
import { evaluateSuitability } from '@/domain/suitability/evaluate';
import { SEED_CATALOG, useCatalog } from '@/hooks/useCatalog';
import { useCompletions } from '@/hooks/useCompletions';
import { useOnline } from '@/hooks/useOnline';
import { useProduct } from '@/hooks/useProduct';
import { t } from '@/i18n';
import { toHistoryWrite } from '@/services/scanService';
import { colors, spacing } from '@/theme';
import type { Product, ProductCompletion } from '@/types';
import {
  completionFormSchema,
  completionToForm,
  toCompletionWrite,
  type CompletionForm,
  type DeclaredMode,
} from '@/utils/completionForm';

const NO_CONDITIONS: string[] = [];
const NUMBER_FIELDS = ['sugars', 'saturatedFat', 'salt'] as const;

/**
 * «Completar datos» (D-27): the user copies from the packaging what the
 * product lacks. Saved privately (users/{uid}/completions) and used only for
 * this user's evaluations; the history entry gets the new verdict.
 */
export function CompleteProductScreen({
  route,
  navigation,
}: RootStackScreenProps<'CompleteProduct'>) {
  const { barcode } = route.params;
  const { data: lookup, isLoading } = useProduct(barcode);
  const completions = useCompletions();

  if (isLoading) {
    return (
      <Screen testID="screen-complete-product">
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel={t('common.loading')}
        />
      </Screen>
    );
  }
  if (!lookup) {
    return (
      <Screen testID="screen-complete-product">
        <AppText>{t('product.notFound')}</AppText>
      </Screen>
    );
  }
  return (
    <CompleteProductForm
      product={lookup.product}
      saved={completions.get(barcode)}
      onDone={() => navigation.goBack()}
    />
  );
}

function CompleteProductForm({
  product,
  saved,
  onDone,
}: {
  product: Product;
  saved: ProductCompletion | undefined;
  onDone: () => void;
}) {
  const user = useCurrentUser();
  const { profile } = useSession();
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const queryClient = useQueryClient();
  const online = useOnline();
  const conditionIds = profile?.conditionIds ?? NO_CONDITIONS;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const fields = useMemo(
    () => fieldsToComplete(product, conditionIds, catalog.rules, saved),
    [product, conditionIds, catalog.rules, saved],
  );
  const asks = (field: CompletionField) => fields.includes(field);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CompletionForm>({
    resolver: zodResolver(completionFormSchema()),
    defaultValues: completionToForm(saved),
  });
  const allergensMode = useWatch({ control, name: 'allergensMode' });
  const tracesMode = useWatch({ control, name: 'tracesMode' });

  /** Saves the new verdict in the history entry and updates the screens. */
  const finish = async (completion: ProductCompletion | undefined) => {
    const { db } = getFirebase();
    const { product: evaluated } = applyCompletion(product, completion);
    const evaluation = evaluateSuitability(evaluated, conditionIds, catalog.rules);
    await reevaluateHistoryEntry(
      db,
      user.uid,
      product.barcode,
      toHistoryWrite(evaluated, evaluation, conditionIds),
    );
    queryClient.setQueryData<ProductCompletion[]>(queryKeys.completions(user.uid), (old) => [
      ...(old ?? []).filter((c) => c.barcode !== product.barcode),
      ...(completion ? [completion] : []),
    ]);
    void queryClient.invalidateQueries({ queryKey: queryKeys.history(user.uid) });
    onDone();
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch {
      setError(t('completeData.saveError'));
      setBusy(false);
    }
  };

  const onSave = handleSubmit((values) =>
    run(async () => {
      const write = toCompletionWrite(product.barcode, values);
      await saveCompletion(getFirebase().db, user.uid, write);
      await finish({ ...write, updatedAt: new Date() });
    }),
  );

  const onRemove = () =>
    run(async () => {
      await deleteCompletion(getFirebase().db, user.uid, product.barcode);
      await finish(undefined);
    });

  const modeOptions = (['unknown', 'none', 'some'] as DeclaredMode[]).map((mode) => ({
    value: mode,
    label: t(`completeData.${mode}`),
  }));

  return (
    <Screen testID="screen-complete-product">
      <AppText variant="title" accessibilityRole="header">
        {t('completeData.title')}
      </AppText>
      <AppText bold>{product.name}</AppText>
      <AppText>{t('completeData.intro')}</AppText>
      {!online ? (
        <Banner tone="warning" message={t('scan.offline')} testID="banner-offline" />
      ) : null}
      {error ? <Banner tone="error" message={error} testID="complete-error" /> : null}
      {errors.root ? (
        <Banner tone="error" message={errors.root.message ?? ''} testID="complete-empty" />
      ) : null}

      {fields.length === 0 ? (
        <AppText testID="complete-nothing">{t('completeData.nothing')}</AppText>
      ) : null}

      {NUMBER_FIELDS.some(asks) ? <AppText muted>{t('completeData.per100')}</AppText> : null}
      {NUMBER_FIELDS.filter(asks).map((name) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <TextField
              label={t(`completeData.${name}`)}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              error={errors[name]?.message}
              testID={`input-complete-${name}`}
            />
          )}
        />
      ))}

      {asks('ingredients') ? (
        <Controller
          control={control}
          name="ingredientsText"
          render={({ field }) => (
            <TextField
              label={t('completeData.ingredients')}
              hint={t('completeData.ingredientsHint')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              multiline
              error={errors.ingredientsText?.message}
              testID="input-complete-ingredients"
            />
          )}
        />
      ) : null}

      {asks('allergens') ? (
        <View style={styles.group}>
          <Controller
            control={control}
            name="allergensMode"
            render={({ field }) => (
              <RadioGroup
                label={t('completeData.allergens')}
                options={modeOptions}
                value={field.value}
                onChange={field.onChange}
                testID="radio-complete-allergens"
              />
            )}
          />
          {allergensMode === 'some' ? (
            <Controller
              control={control}
              name="allergens"
              render={({ field }) => (
                <AllergenPicker
                  value={field.value}
                  onChange={field.onChange}
                  prefix="complete-allergen"
                />
              )}
            />
          ) : null}
          {errors.allergens ? (
            <AppText
              style={styles.error}
              accessibilityRole="alert"
            >{`⚠ ${errors.allergens.message}`}</AppText>
          ) : null}
        </View>
      ) : null}

      {asks('traces') ? (
        <View style={styles.group}>
          <Controller
            control={control}
            name="tracesMode"
            render={({ field }) => (
              <RadioGroup
                label={t('completeData.traces')}
                options={modeOptions}
                value={field.value}
                onChange={field.onChange}
                testID="radio-complete-traces"
              />
            )}
          />
          {tracesMode === 'some' ? (
            <Controller
              control={control}
              name="traces"
              render={({ field }) => (
                <AllergenPicker
                  value={field.value}
                  onChange={field.onChange}
                  prefix="complete-trace"
                />
              )}
            />
          ) : null}
          {errors.traces ? (
            <AppText
              style={styles.error}
              accessibilityRole="alert"
            >{`⚠ ${errors.traces.message}`}</AppText>
          ) : null}
        </View>
      ) : null}

      {fields.length > 0 ? (
        <Button
          title={t('completeData.save')}
          onPress={() => void onSave()}
          loading={busy}
          disabled={busy || !online}
          testID="btn-save-completion"
        />
      ) : null}
      {saved ? (
        <Button
          title={t('completeData.remove')}
          variant="secondary"
          icon="trash-outline"
          onPress={() => void onRemove()}
          disabled={busy || !online}
          testID="btn-remove-completion"
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  error: { color: colors.error },
});
