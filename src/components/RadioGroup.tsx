import { Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouchSize, spacing } from '@/theme';

import { AppText } from './AppText';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  testID?: string;
};

export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  testID,
}: Props<T>) {
  return (
    <View style={styles.container} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText bold>{label}</AppText>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              testID={testID ? `${testID}-${option.value}` : undefined}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={selected}
              style={styles.option}
            >
              <View style={[styles.outer, selected && styles.outerSelected]}>
                {selected ? <View style={styles.inner} /> : null}
              </View>
              <AppText>{option.label}</AppText>
            </Pressable>
          );
        })}
      </View>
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
  options: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchSize,
    paddingRight: spacing.sm,
  },
  outer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerSelected: { borderColor: colors.button },
  inner: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.button },
  error: { color: colors.error },
});
