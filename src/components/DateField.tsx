import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, fontSize, minTouchSize, radius, spacing } from '@/theme';
import { formatLongDate } from '@/utils/dates';

import { AppDialog } from './AppDialog';
import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  label: string;
  value: Date | undefined;
  onChange: (date: Date) => void;
  error?: string;
  maximumDate?: Date;
  minimumDate?: Date;
  testID?: string;
};

/**
 * Date field for Android/iOS (web version: DateField.web.tsx). Shows the date
 * written out in Spanish ("3 de marzo de 1955") and opens the system picker.
 */
export function DateField({
  label,
  value,
  onChange,
  error,
  maximumDate = new Date(),
  minimumDate = new Date(1900, 0, 1),
  testID,
}: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [iosValue, setIosValue] = useState<Date>(value ?? new Date(1960, 0, 1));
  const text = value ? formatLongDate(value) : t('date.placeholder');

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: value ?? new Date(1960, 0, 1),
        mode: 'date',
        maximumDate,
        minimumDate,
        onValueChange: (_event, date) => onChange(date),
      });
    } else {
      setIosValue(value ?? new Date(1960, 0, 1));
      setIosOpen(true);
    }
  };

  return (
    <View style={styles.container}>
      <AppText bold>{label}</AppText>
      <Pressable
        testID={testID}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t('date.a11y', { label, value: value ? text : t('date.none') })}
        style={[styles.field, !!error && styles.fieldError]}
      >
        <AppText style={!value && styles.placeholder}>{text}</AppText>
      </Pressable>
      {error ? (
        <AppText variant="small" style={styles.error} accessibilityRole="alert">
          {`⚠ ${error}`}
        </AppText>
      ) : null}
      <AppDialog
        visible={iosOpen}
        title={label}
        onRequestClose={() => setIosOpen(false)}
        actions={
          <>
            <Button
              title={t('common.accept')}
              onPress={() => {
                onChange(iosValue);
                setIosOpen(false);
              }}
            />
            <Button
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => setIosOpen(false)}
            />
          </>
        }
      >
        <DateTimePicker
          value={iosValue}
          mode="date"
          display="spinner"
          locale="es-ES"
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onValueChange={(_e, date) => setIosValue(date)}
        />
      </AppDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, alignSelf: 'stretch' },
  field: {
    minHeight: minTouchSize + 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  fieldError: { borderColor: colors.error, borderWidth: 2 },
  placeholder: { color: colors.placeholder, fontSize: fontSize.body },
  error: { color: colors.error },
});
