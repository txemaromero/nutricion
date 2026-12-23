import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, fontSize, fontWeight, minTouchSize, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'outline' | 'link';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Custom leading element (e.g. a brand logo). */
  leading?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: ViewStyle;
};

/**
 * Full-width rectangular button with softly rounded corners (prototype v2).
 * Minimum 48 dp tall; text wraps instead of being cut at large font sizes.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  leading,
  loading = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: Props) {
  const inactive = disabled || loading;
  const textColor =
    variant === 'primary'
      ? colors.onButton
      : variant === 'link'
        ? colors.primary
        : colors.buttonSecondaryText;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole={variant === 'link' ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      aria-disabled={inactive}
      aria-busy={loading}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        variant === 'primary' && pressed && styles.primaryPressed,
        variant !== 'primary' && pressed && styles.pressed,
        inactive && (variant === 'primary' ? styles.primaryDisabled : styles.disabled),
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator
            color={variant === 'primary' ? colors.onButton : colors.primary}
            aria-hidden
          />
        ) : (
          <>
            {leading}
            {icon ? <Ionicons name={icon} size={24} color={textColor} /> : null}
            <AppText
              style={[
                styles.label,
                { color: inactive && variant === 'primary' ? colors.onDisabled : textColor },
                variant === 'link' && styles.linkLabel,
              ]}
            >
              {title}
            </AppText>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchSize,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  label: { fontSize: fontSize.body, fontWeight: fontWeight.bold, textAlign: 'center' },
  linkLabel: { textDecorationLine: 'underline' },
  primaryPressed: { backgroundColor: colors.buttonPressed },
  pressed: { opacity: 0.7 },
  primaryDisabled: { backgroundColor: colors.disabled },
  disabled: { opacity: 0.5 },
});

const variantStyles = StyleSheet.create({
  primary: { backgroundColor: colors.button },
  secondary: {
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.buttonSecondaryBorder,
  },
  outline: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  link: { backgroundColor: 'transparent' },
});
