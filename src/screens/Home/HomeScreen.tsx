import { useNavigation } from '@react-navigation/native';

import type { MainTabScreenProps } from '@/app/navigation/types';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { HistoryRow } from '@/components/HistoryRow';
import { Screen } from '@/components/Screen';
import { ToggleChip } from '@/components/ToggleChip';
import { VerdictBarChart } from '@/components/VerdictBarChart';
import { useCurrentUser, useSession } from '@/contexts/SessionContext';
import { countByVerdict, type HistoryRange } from '@/domain/history/history';
import { GENERAL_CONDITION_ID } from '@/domain/suitability/evaluate';
import { SEED_CATALOG, useCatalog } from '@/hooks/useCatalog';
import { useEmailVerified } from '@/hooks/useEmailVerified';
import { useFoodAlerts } from '@/hooks/useFoodAlerts';
import { useHistory } from '@/hooks/useHistory';
import { t } from '@/i18n';
import { hasPasswordProvider, resendVerificationEmail } from '@/services/auth/authService';
import { colors, spacing } from '@/theme';
import { dayPart } from '@/utils/dates';

const RANGES: HistoryRange[] = ['7d', '30d', 'all'];
const RECOMMENDATIONS_PER_CONDITION = 2;

/** Unverified email warning (RF-6: verification is not required to enter). */
function UnverifiedEmailBanner() {
  const user = useCurrentUser();
  const [sent, setSent] = useState(false);
  const verified = useEmailVerified(user);
  if (verified || !hasPasswordProvider(user)) return null;
  return (
    <Banner
      tone="warning"
      message={sent ? t('home.verificationSent') : t('home.unverifiedEmail')}
      testID="banner-unverified"
    >
      {sent ? null : (
        <Button
          title={t('home.resendVerification')}
          variant="secondary"
          onPress={() => {
            void resendVerificationEmail(user).catch(() => undefined);
            setSent(true);
          }}
        />
      )}
    </Banner>
  );
}

function Habits() {
  const { profile } = useSession();
  const { data: catalog = SEED_CATALOG } = useCatalog();
  const sections = useMemo(() => {
    const ids = [...(profile?.conditionIds ?? []), GENERAL_CONDITION_ID];
    return catalog.conditions
      .filter((c) => ids.includes(c.id))
      .map((condition) => ({
        condition,
        recommendations: catalog.recommendations
          .filter((r) => r.conditionId === condition.id)
          .slice(0, RECOMMENDATIONS_PER_CONDITION),
      }))
      .filter((s) => s.recommendations.length > 0);
  }, [catalog, profile?.conditionIds]);

  return (
    <Card title={t('home.habitsTitle')} testID="card-habits">
      {sections.map(({ condition, recommendations }) => (
        <View key={condition.id} style={styles.habitGroup}>
          <AppText bold style={styles.conditionName}>
            {condition.name}
          </AppText>
          {recommendations.map((rec) => (
            <View key={rec.id} style={styles.habit} accessible testID={`habit-${rec.id}`}>
              <AppText bold>{rec.title}</AppText>
              <AppText>{rec.text}</AppText>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

export function HomeScreen() {
  const navigation = useNavigation<MainTabScreenProps<'Home'>['navigation']>();
  const { profile } = useSession();
  const { items, isLoading, isError, showingSavedData, refetch } = useHistory();
  const { unseen: newAlerts } = useFoodAlerts();
  const openAlerts = () => navigation.navigate('Alerts');
  const [range, setRange] = useState<HistoryRange>('30d');
  const counts = useMemo(() => countByVerdict(items, range), [items, range]);
  const name = profile?.nombre ?? '';

  return (
    <Screen testID="screen-home">
      <AppText variant="title" testID="home-greeting">
        {t(`home.greeting.${dayPart()}`, { name })}
      </AppText>
      <UnverifiedEmailBanner />
      {newAlerts.length > 0 ? (
        <Banner
          tone="warning"
          message={t('alerts.homeNew', { count: newAlerts.length })}
          testID="banner-alerts"
        >
          <Button
            title={t('alerts.homeButton')}
            variant="secondary"
            icon="alert-circle-outline"
            onPress={openAlerts}
            testID="btn-home-alerts"
          />
        </Banner>
      ) : null}
      {showingSavedData ? (
        <Banner tone="info" message={t('home.savedData')} testID="banner-saved-data" />
      ) : null}

      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel={t('common.loading')}
        />
      ) : isError ? (
        <Banner tone="error" message={t('home.loadError')}>
          <Button title={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
        </Banner>
      ) : items.length === 0 ? (
        <Card testID="card-empty">
          <EmptyState
            icon="scan-outline"
            title={t('home.emptyTitle')}
            text={t('home.emptyText')}
            actionLabel={t('home.emptyAction')}
            onAction={() => navigation.navigate('Scan')}
            testID="home-empty"
          />
        </Card>
      ) : (
        <>
          <Card title={t('home.recentTitle')} testID="card-recent">
            {items.slice(0, 3).map((item) => (
              <HistoryRow
                key={item.barcode}
                item={item}
                onPress={() => navigation.navigate('ProductDetail', { barcode: item.barcode })}
              />
            ))}
            <Button
              title={t('home.seeHistory')}
              variant="secondary"
              icon="list-outline"
              onPress={() => navigation.navigate('History')}
              testID="btn-see-history"
            />
          </Card>

          <Card title={t('home.chartTitle')} testID="card-chart">
            <View style={styles.ranges} accessibilityRole="radiogroup">
              {RANGES.map((r) => (
                <ToggleChip
                  key={r}
                  label={t(`home.ranges.${r}`)}
                  selected={range === r}
                  onToggle={() => setRange(r)}
                  testID={`range-${r}`}
                />
              ))}
            </View>
            <VerdictBarChart counts={counts} rangeLabel={t(`home.ranges.${range}`)} />
          </Card>
        </>
      )}

      {newAlerts.length === 0 ? (
        <Card title={t('alerts.homeTitle')} testID="card-alerts">
          <AppText>{t('alerts.homeNone')}</AppText>
          <Button
            title={t('alerts.homeButton')}
            variant="secondary"
            icon="notifications-outline"
            onPress={openAlerts}
            testID="btn-home-alerts"
          />
        </Card>
      ) : null}

      <Habits />
      <AppText variant="small" muted center>
        {t('app.medicalDisclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  habitGroup: { gap: spacing.sm },
  conditionName: { color: colors.primary },
  habit: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
});
