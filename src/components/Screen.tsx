import { useMemo, useRef, type ReactNode, type Ref } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { FocusedFieldContext, useFocusedFieldScroll } from '@/hooks/useFocusedFieldScroll';
import { useKeyboard } from '@/hooks/useKeyboard';
import { colors, spacing } from '@/theme';
import { mergeRefs } from '@/utils/refs';

type Props = {
  children: ReactNode;
  /** Scrollable by default so nothing is cut off at 200 % font scale. */
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: ViewStyle;
  testID?: string;
  scrollRef?: Ref<ScrollViewInstance>;
};

export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  contentStyle,
  testID,
  scrollRef,
}: Props) {
  const keyboard = useKeyboard();
  const ownRef = useRef<ScrollViewInstance | null>(null);
  const ref = useMemo(() => mergeRefs(ownRef, scrollRef), [scrollRef]);
  // The focused text field is brought above the keyboard (D-32).
  const { context, onScroll } = useFocusedFieldScroll(ownRef, keyboard);

  return (
    <SafeAreaView style={styles.safe} edges={edges} testID={testID}>
      {scroll ? (
        <FocusedFieldContext.Provider value={context}>
          <ScrollView
            ref={ref}
            // Room to scroll the fields under the keyboard into view.
            contentContainerStyle={[
              styles.content,
              contentStyle,
              keyboard.height > 0 && { paddingBottom: spacing.lg + keyboard.height },
            ]}
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {children}
          </ScrollView>
        </FocusedFieldContext.Provider>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  fill: { flex: 1 },
});
