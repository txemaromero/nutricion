import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fontSize, fontWeight, lineHeight } from '@/theme';

export type TextVariant = 'body' | 'small' | 'large' | 'subtitle' | 'title' | 'display';

type Props = TextProps & {
  variant?: TextVariant;
  muted?: boolean;
  bold?: boolean;
  center?: boolean;
};

/**
 * Base text component. Font scaling stays enabled (system font size is
 * respected); titles are announced as headers by screen readers.
 */
export function AppText({ variant = 'body', muted, bold, center, style, ...rest }: Props) {
  const isHeading = variant === 'title' || variant === 'display' || variant === 'subtitle';
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      {...rest}
      allowFontScaling
      style={[
        styles.base,
        variantStyles[variant],
        muted && styles.muted,
        bold && styles.bold,
        center && styles.center,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { color: colors.text },
  muted: { color: colors.textMuted },
  bold: { fontWeight: fontWeight.bold },
  center: { textAlign: 'center' },
});

const variantStyles = StyleSheet.create({
  small: { fontSize: fontSize.small, lineHeight: lineHeight(fontSize.small) },
  body: { fontSize: fontSize.body, lineHeight: lineHeight(fontSize.body) },
  large: { fontSize: fontSize.large, lineHeight: lineHeight(fontSize.large) },
  subtitle: {
    fontSize: fontSize.subtitle,
    lineHeight: lineHeight(fontSize.subtitle),
    fontWeight: fontWeight.bold,
    color: colors.primary,
  },
  title: {
    fontSize: fontSize.title,
    lineHeight: lineHeight(fontSize.title),
    fontWeight: fontWeight.bold,
    color: colors.primary,
  },
  display: {
    fontSize: fontSize.display,
    lineHeight: lineHeight(fontSize.display),
    fontWeight: fontWeight.bold,
    color: colors.primary,
  },
});
