import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
};

/** Friendly empty state with a clear next step. */
export function EmptyState({ icon, title, text, actionLabel, onAction, testID }: Props) {
  return (
    <View style={styles.container} testID={testID}>
      <Ionicons name={icon} size={64} color={colors.button} importantForAccessibility="no" />
      <AppText variant="large" bold center>
        {title}
      </AppText>
      {text ? <AppText center>{text}</AppText> : null}
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          testID={testID ? `${testID}-action` : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.md, padding: spacing.lg },
});
