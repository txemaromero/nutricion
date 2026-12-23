import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import type { Product, Verdict } from '@/types';

import { AppText } from './AppText';
import { NutriScoreBadge } from './NutriScoreBadge';
import { ProductImage } from './ProductImage';
import { VerdictBadge } from './VerdictBadge';

type Props = {
  product: Product;
  verdict: Verdict;
  onPress: () => void;
  testID?: string;
};

/** Result shown under the camera (prototype v2): tap to open the detail. */
export function ProductResultCard({ product, verdict, onPress, testID }: Props) {
  const subtitle = [product.brand, product.quantity].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      // No label of its own: its name is what it shows (name, brand, Nutri-Score,
      // verdict and "Ver detalle"). A shorter label left visible text out of the
      // name, which speech control users say aloud (WCAG 2.5.3).
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      testID={testID}
    >
      <View style={styles.header}>
        <ProductImage uri={product.imageUrl} />
        <View style={styles.info}>
          <AppText variant="large" bold testID="result-name">
            {product.name}
          </AppText>
          {subtitle ? <AppText muted>{subtitle}</AppText> : null}
        </View>
      </View>
      <NutriScoreBadge nutriScore={product.nutriScore} testID="result-nutriscore" />
      <VerdictBadge verdict={verdict} variant="global" testID="result-verdict" />
      <View style={styles.more}>
        <AppText style={styles.moreText}>{t('scan.viewDetail')}</AppText>
        <Ionicons name="chevron-forward" size={24} color={colors.primary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.background,
  },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  info: { flex: 1, gap: spacing.xs },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: 48 },
  moreText: { color: colors.primary, fontWeight: '700' },
});
