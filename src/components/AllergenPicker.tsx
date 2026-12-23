import { StyleSheet, View } from 'react-native';

import { allergenLabel } from '@/i18n/labels';
import { spacing } from '@/theme';
import { EU_ALLERGENS } from '@/utils/productForm';

import { ToggleChip } from './ToggleChip';

type Props = {
  value: string[];
  onChange: (tags: string[]) => void;
  /** testID prefix for each chip: "<prefix>-gluten". */
  prefix: string;
};

/** The 14 allergens of EU Regulation 1169/2011 as toggle chips. */
export function AllergenPicker({ value, onChange, prefix }: Props) {
  const toggle = (tag: string) =>
    onChange(value.includes(tag) ? value.filter((v) => v !== tag) : [...value, tag]);
  return (
    <View style={styles.chips}>
      {EU_ALLERGENS.map((tag) => (
        <ToggleChip
          key={tag}
          label={allergenLabel(tag)}
          selected={value.includes(tag)}
          onToggle={() => toggle(tag)}
          testID={`${prefix}-${tag.replace('en:', '')}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
