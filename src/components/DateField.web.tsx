import { format } from 'date-fns';
import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  value: Date | undefined;
  onChange: (date: Date) => void;
  error?: string;
  maximumDate?: Date;
  minimumDate?: Date;
  testID?: string;
};

/** Web: the browser's native, accessible <input type="date">. */
export function DateField({
  label,
  value,
  onChange,
  error,
  maximumDate = new Date(),
  minimumDate = new Date(1900, 0, 1),
  testID,
}: Props) {
  return (
    <View style={styles.container}>
      <AppText bold>{label}</AppText>
      {createElement('input', {
        type: 'date',
        'aria-label': label,
        'aria-invalid': Boolean(error),
        'data-testid': testID,
        value: value ? format(value, 'yyyy-MM-dd') : '',
        max: format(maximumDate, 'yyyy-MM-dd'),
        min: format(minimumDate, 'yyyy-MM-dd'),
        onChange: (event: { target: { value: string } }) => {
          const [y, m, d] = event.target.value.split('-').map(Number);
          if (y && m && d) onChange(new Date(y, m - 1, d));
        },
        style: {
          fontSize: fontSize.body,
          padding: spacing.sm + 2,
          borderRadius: radius.md,
          border: `${error ? 2 : 1}px solid ${error ? colors.error : colors.border}`,
          color: colors.text,
          fontFamily: 'inherit',
          minHeight: 52,
        },
      })}
      {error ? (
        <AppText variant="small" style={styles.error} accessibilityRole="alert">
          {`⚠ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, alignSelf: 'stretch' },
  error: { color: colors.error },
});
