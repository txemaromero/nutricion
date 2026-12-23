import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { colors, minTouchSize, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  selected: boolean;
  onToggle: () => void;
  testID?: string;
};

/** Compact multi-select option (role checkbox, 48 dp, check icon + border). */
export function ToggleChip({ label, selected, onToggle, testID }: Props) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={selected}
      style={[styles.chip, selected && styles.selected]}
      testID={testID}
    >
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? colors.button : colors.textMuted}
      />
      <AppText style={selected && styles.selectedText}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTouchSize,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  selected: { borderColor: colors.button, borderWidth: 2, backgroundColor: colors.infoBackground },
  selectedText: { fontWeight: '700' },
});
