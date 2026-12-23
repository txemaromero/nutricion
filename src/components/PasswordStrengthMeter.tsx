import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { passwordStrength, type PasswordStrength } from '@/utils/passwordStrength';

import { AppText } from './AppText';

const LEVELS: Record<Exclude<PasswordStrength, 'empty'>, { bars: number; color: string }> = {
  tooShort: { bars: 1, color: colors.error },
  weak: { bars: 1, color: colors.error },
  medium: { bars: 2, color: colors.warning },
  strong: { bars: 3, color: colors.success },
};

/** Bars + text (never colour alone). */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const strength = passwordStrength(password);
  if (strength === 'empty') return null;
  const { bars, color } = LEVELS[strength];
  const label = t('register.strength.label', { value: t(`register.strength.${strength}`) });
  return (
    <View style={styles.container} accessibilityLiveRegion="polite" testID="password-strength">
      <View style={styles.bars} importantForAccessibility="no-hide-descendants">
        {[1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.bar, { backgroundColor: i <= bars ? color : colors.divider }]}
          />
        ))}
      </View>
      <AppText variant="small" style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  bars: { flexDirection: 'row', gap: spacing.xs },
  bar: { flex: 1, height: 8, borderRadius: radius.sm },
});
