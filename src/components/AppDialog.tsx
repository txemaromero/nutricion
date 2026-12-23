import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { FocusedFieldContext } from '@/hooks/useFocusedFieldScroll';
import { useKeyboard } from '@/hooks/useKeyboard';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  children?: ReactNode;
  /** Buttons, stacked vertically (easier to hit and to read at large font sizes). */
  actions: ReactNode;
  onRequestClose: () => void;
  testID?: string;
};

/**
 * Accessible modal dialog. Used instead of Alert.alert because the native
 * alert is a no-op on react-native-web and cannot contain text fields.
 */
export function AppDialog({
  visible,
  title,
  message,
  children,
  actions,
  onRequestClose,
  testID,
}: Props) {
  // The Modal's window does not shrink for the keyboard (edge to edge): its
  // height is added as bottom space, so the dialog sits above the keyboard
  // instead of hiding its buttons under it (found by hand, 21-12-2026).
  const keyboard = useKeyboard();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
      statusBarTranslucent
    >
      <View
        style={[styles.backdrop, { paddingBottom: spacing.lg + keyboard.height }]}
        testID={testID ? `${testID}-backdrop` : undefined}
      >
        <View style={styles.dialog} accessibilityViewIsModal testID={testID}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <AppText variant="subtitle">{title}</AppText>
            {message ? <AppText>{message}</AppText> : null}
            {/* Fields in a dialog must not scroll the screen behind it (D-32). */}
            <FocusedFieldContext.Provider value={null}>
              {children}
              <View style={styles.actions}>{actions}</View>
            </FocusedFieldContext.Provider>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  content: { padding: spacing.lg, gap: spacing.md },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
