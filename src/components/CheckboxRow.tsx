import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouchSize, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  checked: boolean;
  onToggle: () => void;
  description?: string;
  testID?: string;
};

/**
 * Large checkbox where the whole row is the touch target (fixes the
 * deselection problem found in the user test of the prototype).
 */
export function CheckboxRow({ label, checked, onToggle, description, testID }: Props) {
  return (
    <Pressable
      testID={testID}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityHint={description}
      aria-checked={checked}
      style={({ pressed }) => [styles.row, checked && styles.rowChecked, pressed && styles.pressed]}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Ionicons name="checkmark" size={26} color={colors.onButton} /> : null}
      </View>
      <AppText style={styles.label}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchSize + 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  rowChecked: {
    borderColor: colors.button,
    borderWidth: 2,
    backgroundColor: colors.infoBackground,
  },
  pressed: { opacity: 0.8 },
  box: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  boxChecked: { backgroundColor: colors.button, borderColor: colors.button },
  label: { flex: 1 },
});
