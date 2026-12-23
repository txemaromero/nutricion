import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Tone = 'info' | 'success' | 'warning' | 'error';

const TONES: Record<
  Tone,
  { fg: string; bg: string; icon: ComponentProps<typeof Ionicons>['name'] }
> = {
  info: { fg: colors.info, bg: colors.infoBackground, icon: 'information-circle' },
  success: { fg: colors.success, bg: colors.successBackground, icon: 'checkmark-circle' },
  warning: { fg: colors.warning, bg: colors.warningBackground, icon: 'warning' },
  error: { fg: colors.error, bg: colors.errorBackground, icon: 'alert-circle' },
};

type Props = {
  tone?: Tone;
  message: string;
  children?: ReactNode;
  testID?: string;
};

/** Visible, announced message: icon + text + colour (never colour alone). */
export function Banner({ tone = 'info', message, children, testID }: Props) {
  const { fg, bg, icon } = TONES[tone];
  return (
    <View style={[styles.container, { backgroundColor: bg, borderColor: fg }]} testID={testID}>
      {/* The message is one accessible element; action buttons stay reachable. */}
      <View
        style={styles.row}
        accessible
        accessibilityRole="alert"
        accessibilityLabel={message}
        accessibilityLiveRegion="polite"
      >
        <Ionicons name={icon} size={28} color={fg} importantForAccessibility="no" />
        <AppText style={[styles.text, { color: fg }]}>{message}</AppText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  text: { flex: 1 },
});
