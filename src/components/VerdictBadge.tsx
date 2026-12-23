import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import type { Verdict } from '@/types';

import { AppText } from './AppText';

/** Shared with the chart so a verdict always has the same icon. */
export const VERDICT_ICONS: Record<Verdict, ComponentProps<typeof Ionicons>['name']> = {
  APTO: 'checkmark-circle',
  PRECAUCION: 'warning',
  NO_RECOMENDADO: 'close-circle',
  SIN_DATOS: 'help-circle',
};

type Props = {
  verdict: Verdict;
  /** "global" uses the longer wording ("Apto para tu perfil"). */
  variant?: 'chip' | 'global';
  testID?: string;
};

/** Verdict = icon + text + colour, never colour alone (RNF accesibilidad). */
export function VerdictBadge({ verdict, variant = 'chip', testID }: Props) {
  const { foreground, background } = colors.verdict[verdict];
  const isGlobal = variant === 'global';
  const label = isGlobal ? t(`verdict.global.${verdict}`) : t(`verdict.${verdict}`);
  return (
    <View
      style={[
        styles.base,
        isGlobal ? styles.global : styles.chip,
        { backgroundColor: background, borderColor: foreground },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      testID={testID}
    >
      <Ionicons name={VERDICT_ICONS[verdict]} size={isGlobal ? 36 : 22} color={foreground} />
      <AppText
        style={[styles.text, isGlobal && styles.globalText, { color: foreground }]}
        variant={isGlobal ? 'large' : 'small'}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 2,
    borderRadius: radius.pill,
  },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  global: {
    alignSelf: 'stretch',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  text: { fontWeight: fontWeight.bold, flexShrink: 1 },
  globalText: { fontSize: fontSize.subtitle },
});
