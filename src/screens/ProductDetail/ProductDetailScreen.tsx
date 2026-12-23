import { useNavigation } from '@react-navigation/native';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { RootStackScreenProps } from '@/app/navigation/types';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { NutriScoreBadge } from '@/components/NutriScoreBadge';
import { ProductImage } from '@/components/ProductImage';
import { Screen } from '@/components/Screen';
import { SpeakButton } from '@/components/SpeakButton';
import { VerdictBadge } from '@/components/VerdictBadge';
import { useSession } from '@/contexts/SessionContext';
import {
  evaluateSuitability,
  GENERAL_CONDITION_ID,
  type ConditionResult,
} from '@/domain/suitability/evaluate';
import {
  applyCompletion,
  fieldsToComplete,
  type CompletionField,
} from '@/domain/product/completion';
import { SEED_CATALOG, useCatalog, type CatalogResult } from '@/hooks/useCatalog';
import { useCompletions } from '@/hooks/useCompletions';
import { scanErrorMessage, useProduct } from '@/hooks/useProduct';
import { t } from '@/i18n';
import { allergenLabel, factLabel } from '@/i18n/labels';
import { verdictSpeech } from '@/services/speech/verdictSpeech';
import { colors, radius, spacing } from '@/theme';
import type { Product } from '@/types';

import { deductionNotes } from './deductionNotes';
import { NutritionTable } from './NutritionTable';

const NO_CONDITIONS: string[] = [];

function ConditionCard({ result, catalog }: { result: ConditionResult; catalog: CatalogResult }) {
  const condition = catalog.conditions.find((c) => c.id === result.conditionId);
  const recommendations = result.recommendationIds
    .map((id) => catalog.recommendations.find((r) => r.id === id))
    .filter((r) => r !== undefined);
  return (
    <View style={styles.card} testID={`condition-result-${result.conditionId}`}>
      <AppText variant="large" bold>
        {condition?.name ?? result.conditionId}
      </AppText>
      <VerdictBadge verdict={result.verdict} />
      {result.reasons.map((reason) => (
        <AppText key={reason}>{`• ${reason}`}</AppText>
      ))}
      {result.missingFields.length > 0 && result.verdict === 'SIN_DATOS' ? (
        <AppText muted>
          {t('product.missingData', { fields: result.missingFields.map(factLabel).join(', ') })}
        </AppText>
      ) : null}
      {recommendations.map((rec) => (
        <View key={rec.id} style={styles.advice} accessible testID={`advice-${rec.id}`}>
          <AppText bold>{`${t('product.advice')}: ${rec.title}`}</AppText>
          <AppText>{rec.text}</AppText>
        </View>
      ))}
    </View>
  );
}

/** Offers to copy missing data from the packaging, or shows what the user added (D-27). */
function CompletionCard({
  completed,
  canComplete,
  onPress,
}: {
  completed: CompletionField[];
  canComplete: boolean;
  onPress: () => void;
}) {
  if (completed.length > 0) {
    const fields = completed.map((f) => t(`completeData.fields.${f}`)).join(', ');
    return (
      <View style={styles.deduced} testID="completed-data">
        <AppText bold>{t('completeData.completedTitle')}</AppText>
        <AppText>{t('completeData.completedText', { fields })}</AppText>
        <Button
          title={t('completeData.edit')}
          variant="secondary"
          icon="create-outline"
          onPress={onPress}
          testID="btn-edit-completion"
        />
      </View>
    );
  }
  if (!canComplete) return null;
  return (
    <View style={styles.deduced} testID="complete-data-card">
      <AppText bold>{t('completeData.cardTitle')}</AppText>
      <AppText>{t('completeData.cardText')}</AppText>
      <Button
        title={t('completeData.cardButton')}
        icon="create-outline"
        onPress={onPress}
        testID="btn-complete-data"
      />
    </View>
  );
}

/** What the evaluation deduced from the product's own data (D-26). */
function DeducedData({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;
  return (
    <View style={styles.deduced} testID="deduced-data">
      <AppText bold>{t('product.deduced.title')}</AppText>
      <AppText muted>{t('product.deduced.intro')}</AppText>
      {notes.map((note) => (
        <AppText key={note}>{`• ${note}`}</AppText>
      ))}
    </View>
  );
}

function TagList({ tags, empty }: { tags: string[] | undefined; empty: string }) {
  if (tags === undefined) return <AppText muted>{t('product.unknownAllergens')}</AppText>;
  if (tags.length === 0) return <AppText muted>{empty}</AppText>;
  return <AppText>{tags.map(allergenLabel).join(', ')}</AppText>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="subtitle">{title}</AppText>
      {children}
    </View>
  );
}

function ProductDetail({ product, source }: { product: Product; source: string }) {
  const { profile } = useSession();
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const conditionIds = profile?.conditionIds ?? NO_CONDITIONS;
  const navigation = useNavigation<RootStackScreenProps<'ProductDetail'>['navigation']>();
  // The user's own data from the packaging fills in what the product lacks (D-27).
  const saved = useCompletions().get(product.barcode);
  const completion = useMemo(() => applyCompletion(product, saved), [product, saved]);
  // Re-evaluated on display: the user's conditions may have changed (RF-4).
  const evaluation = useMemo(
    () => evaluateSuitability(completion.product, conditionIds, catalog.rules),
    [completion.product, conditionIds, catalog.rules],
  );
  const toComplete = useMemo(
    () => fieldsToComplete(product, conditionIds, catalog.rules),
    [product, conditionIds, catalog.rules],
  );
  const subtitle = [product.brand, product.quantity].filter(Boolean).join(' · ');

  return (
    <>
      <View style={styles.header}>
        <ProductImage uri={product.imageUrl} size={120} />
        <View style={styles.headerText}>
          <AppText variant="title" testID="detail-name">
            {product.name}
          </AppText>
          {subtitle ? <AppText muted>{subtitle}</AppText> : null}
          <AppText variant="small" muted>
            {t('scan.code', { code: product.barcode })}
          </AppText>
        </View>
      </View>

      <VerdictBadge verdict={evaluation.globalVerdict} variant="global" testID="detail-verdict" />
      <SpeakButton
        getText={() => verdictSpeech(completion.product, evaluation, catalog.conditions)}
      />

      <Section title={t('product.yourEvaluation')}>
        {conditionIds.length === 0 ? <AppText muted>{t('product.noConditions')}</AppText> : null}
        {evaluation.results
          .filter((r) => r.conditionId !== GENERAL_CONDITION_ID || r.verdict !== 'APTO')
          .map((result) => (
            <ConditionCard key={result.conditionId} result={result} catalog={catalog} />
          ))}
        <DeducedData notes={deductionNotes(evaluation.deductions)} />
        <CompletionCard
          completed={completion.completed}
          canComplete={toComplete.length > 0}
          onPress={() => navigation.navigate('CompleteProduct', { barcode: product.barcode })}
        />
      </Section>

      <Section title={t('nutriScore.title')}>
        <NutriScoreBadge nutriScore={product.nutriScore} testID="detail-nutriscore" />
      </Section>

      <Section title={t('product.nutrition')}>
        <NutritionTable product={product} />
      </Section>

      <Section title={t('product.ingredients')}>
        <AppText>{product.ingredientsText ?? t('product.noIngredients')}</AppText>
      </Section>

      <Section title={t('product.allergens')}>
        <TagList tags={product.allergens} empty={t('product.noAllergens')} />
      </Section>

      <Section title={t('product.traces')}>
        <TagList tags={product.traces} empty={t('product.noTraces')} />
      </Section>

      <Section title={t('product.nova')}>
        <AppText>
          {product.novaGroup
            ? t(`product.novaGroups.${product.novaGroup as 1 | 2 | 3 | 4}`)
            : t('product.novaUnknown')}
        </AppText>
      </Section>

      <Section title={t('product.source')}>
        <AppText testID="detail-source">
          {t(`product.sources.${source as 'off' | 'cache' | 'user'}`)}
        </AppText>
      </Section>
    </>
  );
}

/** Detalle de producto. */
export function ProductDetailScreen({ route, navigation }: RootStackScreenProps<'ProductDetail'>) {
  const { barcode, alreadyRegistered = false } = route.params;
  const { data, isLoading, error, refetch } = useProduct(barcode);

  return (
    <Screen testID="screen-product-detail">
      {alreadyRegistered && data ? (
        <Banner tone="info" message={t('product.alreadyRegistered')} testID="already-registered" />
      ) : null}
      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText>{t('scan.searching')}</AppText>
        </View>
      ) : error ? (
        <Banner tone="error" message={scanErrorMessage(error)}>
          <Button title={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
        </Banner>
      ) : data ? (
        <ProductDetail product={data.product} source={data.source} />
      ) : (
        <Banner tone="info" message={t('product.notFound')} />
      )}

      <Banner tone="info" message={t('app.medicalDisclaimer')} testID="medical-disclaimer" />
      <Button
        title={t('scan.scanAgain')}
        icon="scan-outline"
        onPress={() => navigation.navigate('MainTabs', { screen: 'Scan' })}
        testID="btn-detail-scan-again"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', flexWrap: 'wrap' },
  headerText: { flex: 1, minWidth: 180, gap: spacing.xs },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  deduced: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  advice: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.infoBackground,
  },
  loading: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
});
