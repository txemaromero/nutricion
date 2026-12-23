import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { VerdictCounts } from '@/domain/history/history';
import { t } from '@/i18n';
import { colors, fontSize, radius, spacing } from '@/theme';
import type { Verdict } from '@/types';

import { AppText } from './AppText';
import { VERDICT_ICONS } from './VerdictBadge';

const ORDER: Verdict[] = ['APTO', 'PRECAUCION', 'NO_RECOMENDADO', 'SIN_DATOS'];

/** Smallest visible bar for a non-zero count. */
const MIN_BAR_PERCENT = 3;

export function chartSummary(counts: VerdictCounts): string {
  return t('home.chartSummary', {
    apto: counts.APTO,
    precaucion: counts.PRECAUCION,
    noRecomendado: counts.NO_RECOMENDADO,
    sinDatos: counts.SIN_DATOS,
  });
}

/** Bar length as a percentage of the largest count. */
export function barPercent(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.max(MIN_BAR_PERCENT, Math.round((count / max) * 100));
}

/**
 * Horizontal bar chart of products per verdict. One row per verdict with its
 * icon, full name and number above the bar: names never overlap or get cut,
 * whatever the system font size (vertical bars with axis labels did). Screen
 * readers get a text summary of the whole chart.
 */
export function VerdictBarChart({
  counts,
  rangeLabel,
}: {
  counts: VerdictCounts;
  rangeLabel: string;
}) {
  const verdicts = ORDER.filter((v) => v !== 'SIN_DATOS' || counts.SIN_DATOS > 0);
  const max = Math.max(...verdicts.map((v) => counts[v]));
  const total = verdicts.reduce((sum, v) => sum + counts[v], 0);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('home.chartA11y', { range: rangeLabel, summary: chartSummary(counts) })}
      testID="verdict-chart"
    >
      {total === 0 ? (
        <AppText muted>{t('home.chartEmpty')}</AppText>
      ) : (
        <View importantForAccessibility="no-hide-descendants" style={styles.rows}>
          {verdicts.map((verdict) => {
            const { foreground } = colors.verdict[verdict];
            return (
              <View key={verdict} style={styles.row} testID={`chart-row-${verdict}`}>
                <View style={styles.legend}>
                  <Ionicons name={VERDICT_ICONS[verdict]} size={24} color={foreground} />
                  <AppText style={styles.label}>{t(`verdict.${verdict}`)}</AppText>
                  <AppText bold style={styles.count}>
                    {String(counts[verdict])}
                  </AppText>
                </View>
                <View style={styles.track}>
                  <View
                    testID={`chart-bar-${verdict}`}
                    style={[
                      styles.bar,
                      {
                        width: `${barPercent(counts[verdict], max)}%`,
                        backgroundColor: foreground,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.md, paddingTop: spacing.sm },
  row: { gap: spacing.xs },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flex: 1, fontSize: fontSize.body, color: colors.text },
  count: { fontSize: fontSize.body },
  track: {
    height: 20,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  bar: { height: '100%', borderRadius: radius.sm },
});
