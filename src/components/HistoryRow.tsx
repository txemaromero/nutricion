import { Pressable, StyleSheet, View } from 'react-native';

import type { HistoryItem } from '@/domain/history/history';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';
import { formatShortDate } from '@/utils/dates';

import { AppText } from './AppText';
import { ProductImage } from './ProductImage';
import { VerdictBadge } from './VerdictBadge';

type Props = { item: HistoryItem; onPress: () => void; detailed?: boolean };

/** One consulted product: thumbnail, name, verdict chip (and dates in History). */
export function HistoryRow({ item, onPress, detailed = false }: Props) {
  const date = formatShortDate(item.scannedAt);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('history.itemA11y', {
        name: item.productName,
        verdict: t(`verdict.${item.effectiveVerdict}`),
        date,
      })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID={`history-${item.barcode}`}
    >
      <ProductImage uri={item.imageUrl} size={64} />
      <View style={styles.info}>
        <AppText bold>{item.productName}</AppText>
        {detailed && item.brand ? <AppText muted>{item.brand}</AppText> : null}
        <VerdictBadge verdict={item.effectiveVerdict} />
        {detailed ? (
          <>
            <AppText variant="small" muted>
              {t('history.lastScan', { date })} · {t('history.times', { count: item.count })}
            </AppText>
            {item.recalculated ? (
              <AppText variant="small" muted>
                {t('history.recalculated')}
              </AppText>
            ) : null}
          </>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    minHeight: 72,
  },
  pressed: { opacity: 0.7 },
  info: { flex: 1, gap: spacing.xs },
});
