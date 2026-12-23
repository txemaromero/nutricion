import { forwardRef, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type ViewInstance,
} from 'react-native';

import { useFocusedFieldContext } from '@/hooks/useFocusedFieldScroll';
import { t } from '@/i18n';
import { colors, fontSize, minTouchSize, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  hint?: string;
  /** Shows a "Mostrar/Ocultar" toggle for passwords. */
  password?: boolean;
  testID?: string;
};

/**
 * Labelled text field: the label is always visible above the input (never
 * only a placeholder), errors are announced and shown in text, not only colour.
 * When focused, its Screen brings it above the keyboard (D-32): the whole
 * field, so the hint or the error below it stays in view too.
 */
export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
  { label, error, hint, password = false, testID, editable = true, onFocus, onBlur, ...inputProps },
  ref,
) {
  const [hidden, setHidden] = useState(password);
  const description = [error, hint].filter(Boolean).join('. ');
  const box = useRef<ViewInstance | null>(null);
  const focusedField = useFocusedFieldContext();

  return (
    <View ref={box} style={styles.container}>
      <AppText bold nativeID={testID ? `${testID}-label` : undefined}>
        {label}
      </AppText>
      <View
        style={[styles.inputRow, !!error && styles.inputError, !editable && styles.inputReadOnly]}
      >
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={description || undefined}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={hidden}
          editable={editable}
          // A read-only value wraps: on one line, large text pushed the start
          // of the email out of view (checked at 200 %).
          multiline={!editable}
          scrollEnabled={editable}
          allowFontScaling
          style={styles.input}
          {...inputProps}
          onFocus={(event) => {
            focusedField?.focused(box.current);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            focusedField?.blurred(box.current);
            onBlur?.(event);
          }}
        />
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? `${t('common.show')} ${label}` : `${t('common.hide')} ${label}`
            }
            style={styles.toggle}
            testID={testID ? `${testID}-toggle` : undefined}
          >
            <AppText style={styles.toggleText}>
              {hidden ? t('common.show') : t('common.hide')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {hint && !error ? (
        <AppText variant="small" muted>
          {hint}
        </AppText>
      ) : null}
      {error ? (
        <AppText
          variant="small"
          style={styles.error}
          accessibilityRole="alert"
          testID={testID ? `${testID}-error` : undefined}
        >
          {`⚠ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: spacing.xs, alignSelf: 'stretch' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchSize + 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  inputError: { borderColor: colors.error, borderWidth: 2 },
  inputReadOnly: { backgroundColor: colors.surface },
  input: {
    flex: 1,
    fontSize: fontSize.body,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: 'center',
  },
  toggle: {
    minHeight: minTouchSize,
    minWidth: minTouchSize,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  toggleText: { color: colors.primary, fontSize: fontSize.small },
  error: { color: colors.error },
});
