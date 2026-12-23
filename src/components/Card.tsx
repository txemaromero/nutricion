import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = { title?: string; children: ReactNode; testID?: string };

/** Section card with a heading (Home cards, profile sections). */
export function Card({ title, children, testID }: Props) {
  return (
    <View style={styles.card} testID={testID}>
      {title ? <AppText variant="subtitle">{title}</AppText> : null}
      {children}
    </View>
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
});
