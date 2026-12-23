import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import {
  trafficLight,
  type TrafficLevel,
  type TrafficNutrient,
} from '@/domain/product/trafficLight';
import { t } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import type { Product } from '@/types';
import { formatEnergy, formatGrams } from '@/utils/format';

const LEVEL_COLORS: Record<TrafficLevel, { fg: string; bg: string }> = {
  low: { fg: colors.success, bg: colors.successBackground },
  medium: { fg: colors.warning, bg: colors.warningBackground },
  high: { fg: colors.error, bg: colors.errorBackground },
};

type Row = { key: string; label: string; value?: string; level?: TrafficLevel };

/** Values per 100 g / 100 ml with the FSA traffic light (text + colour). */
export function NutritionTable({ product }: { product: Product }) {
  const n = product.nutriments;
  const isBeverage = product.category === 'beverage';
  // Nutrients without a FSA traffic light: shown without a level.
  const grams = (
    key: TrafficNutrient | 'carbohydrates' | 'fiber' | 'proteins',
    value: number | undefined,
  ): Row => ({
    key,
    label: t(`product.nutrients.${key}`),
    value: value !== undefined ? formatGrams(value) : undefined,
    level:
      key === 'carbohydrates' || key === 'fiber' || key === 'proteins'
        ? undefined
        : trafficLight(key, value, isBeverage),
  });
  const rows: Row[] = [
    {
      key: 'energy',
      label: t('product.nutrients.energy'),
      value: formatEnergy(n.energyKcal100g, n.energyKj100g),
    },
    grams('fat', n.fat100g),
    grams('saturatedFat', n.saturatedFat100g),
    grams('carbohydrates', n.carbohydrates100g),
    grams('sugars', n.sugars100g),
    grams('salt', n.salt100g),
    grams('fiber', n.fiber100g),
    grams('proteins', n.proteins100g),
  ];

  return (
    <View style={styles.table} testID="nutrition-table">
      <AppText muted>{isBeverage ? t('product.per100ml') : t('product.per100g')}</AppText>
      {rows.map((row) => {
        const levelText = row.level ? t(`product.levels.${row.level}`) : undefined;
        const value = row.value ?? t('product.noData');
        return (
          <View
            key={row.key}
            style={styles.row}
            accessible
            accessibilityLabel={[row.label, value, levelText].filter(Boolean).join(', ')}
            testID={`nutrient-${row.key}`}
          >
            <AppText style={styles.label}>{row.label}</AppText>
            <AppText bold style={styles.value}>
              {value}
            </AppText>
            {row.level ? (
              <View
                style={[styles.level, { backgroundColor: LEVEL_COLORS[row.level].bg }]}
                testID={`level-${row.key}`}
              >
                <View style={[styles.dot, { backgroundColor: LEVEL_COLORS[row.level].fg }]} />
                <AppText variant="small" bold style={{ color: LEVEL_COLORS[row.level].fg }}>
                  {levelText}
                </AppText>
              </View>
            ) : (
              <View style={styles.levelPlaceholder} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    minHeight: 48,
  },
  label: { flexGrow: 1, flexBasis: 140 },
  value: { minWidth: 80, textAlign: 'right' },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    minWidth: 84,
  },
  levelPlaceholder: { minWidth: 84 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
