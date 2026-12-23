import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CheckboxRow } from '@/components/CheckboxRow';
import { Screen } from '@/components/Screen';
import { useCurrentUser } from '@/contexts/SessionContext';
import { readAlertNotifications } from '@/data/local/alertsState';
import { useFoodAlerts } from '@/hooks/useFoodAlerts';
import { reportBackgroundError } from '@/hooks/useProduct';
import { t } from '@/i18n';
import {
  disableAlertNotifications,
  enableAlertNotifications,
} from '@/services/alerts/alertsBackgroundCheck';
import { colors, radius, spacing } from '@/theme';
import type { AlertProduct, FoodAlert } from '@/types';
import { formatLongDate } from '@/utils/dates';

/** Products shown per alert; the rest are on AESAN's page. */
const MAX_PRODUCTS = 3;

function ProductLines({ product }: { product: AlertProduct }) {
  const rows: [string, string | undefined][] = [
    [t('alerts.brand'), product.brand],
    [t('alerts.lots'), product.lots],
    [t('alerts.bestBefore'), product.bestBefore],
    [t('alerts.format'), product.format],
  ];
  return (
    <View style={styles.product}>
      {product.name ? <AppText bold>{product.name}</AppText> : null}
      {rows.map(([label, value]) =>
        value ? <AppText key={label}>{`${label}: ${value}`}</AppText> : null,
      )}
    </View>
  );
}

function AlertCard({ alert, isNew }: { alert: FoodAlert; isNew: boolean }) {
  const [summary] = alert.summary.split('\n');
  const more = alert.products.length - MAX_PRODUCTS;
  return (
    <Card testID={`alert-${alert.id}`}>
      <View style={styles.meta}>
        {isNew ? (
          <View style={styles.newTag}>
            <AppText bold style={styles.newText}>
              {t('alerts.new')}
            </AppText>
          </View>
        ) : null}
        <AppText bold>{t(`alerts.kinds.${alert.kind}`)}</AppText>
      </View>
      <AppText muted>{t('alerts.published', { date: formatLongDate(alert.publishedAt) })}</AppText>
      <AppText variant="large" bold>
        {alert.title}
      </AppText>
      {summary ? <AppText>{summary}</AppText> : null}
      {alert.products.slice(0, MAX_PRODUCTS).map((product, index) => (
        <ProductLines key={`${product.name ?? ''}-${index}`} product={product} />
      ))}
      {more > 0 ? <AppText muted>{t('alerts.moreProducts', { count: more })}</AppText> : null}
      <Button
        title={t('alerts.open')}
        variant="secondary"
        icon="open-outline"
        onPress={() => void Linking.openURL(alert.url).catch(reportBackgroundError)}
        testID={`btn-alert-open-${alert.id}`}
      />
    </Card>
  );
}

/** Notifications are a phone feature: on the web the browser has none here. */
function NotifyToggle({ alertIds }: { alertIds: string[] }) {
  const user = useCurrentUser();
  const [on, setOn] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void readAlertNotifications().then(setOn);
  }, []);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    setDenied(false);
    try {
      if (on) {
        await disableAlertNotifications();
        setOn(false);
      } else {
        const granted = await enableAlertNotifications(user.uid, alertIds);
        setOn(granted);
        setDenied(!granted);
      }
    } catch (e) {
      reportBackgroundError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <CheckboxRow
        label={t('alerts.notify')}
        checked={on}
        onToggle={() => void toggle()}
        testID="check-alert-notifications"
      />
      <AppText variant="small" muted>
        {t('alerts.notifyHint')}
      </AppText>
      {denied ? <Banner tone="warning" message={t('alerts.notifyDenied')} /> : null}
    </>
  );
}

/** Alertas alimentarias (D-33): AESAN alerts for the user, newest first. */
export function AlertsScreen() {
  const { alerts, unseen, isLoading, error, refetch, markSeen } = useFoodAlerts();
  const unseenIds = new Set(unseen.map((a) => a.id));
  const lastFetched = alerts.reduce<Date | null>(
    (latest, a) => (!latest || a.fetchedAt > latest ? a.fetchedAt : latest),
    null,
  );
  // "Nueva" stays while the screen is open; leaving it records them as seen.
  useFocusEffect(useCallback(() => () => markSeen(), [markSeen]));

  return (
    <Screen testID="screen-alerts">
      <AppText variant="title" center>
        {t('alerts.title')}
      </AppText>
      <AppText>{t('alerts.intro')}</AppText>
      {Platform.OS !== 'web' ? <NotifyToggle alertIds={alerts.map((a) => a.id)} /> : null}

      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel={t('common.loading')}
        />
      ) : error && alerts.length === 0 ? (
        <Banner tone="error" message={t('alerts.loadError')}>
          <Button title={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
        </Banner>
      ) : alerts.length === 0 ? (
        <Banner tone="info" message={t('alerts.empty')} testID="alerts-empty" />
      ) : (
        alerts.map((alert) => (
          <AlertCard key={alert.id} alert={alert} isNew={unseenIds.has(alert.id)} />
        ))
      )}

      {lastFetched ? (
        <AppText variant="small" muted>
          {t('alerts.source', { date: formatLongDate(lastFetched) })}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  newTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.warning,
  },
  newText: { color: colors.text },
  product: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
});
