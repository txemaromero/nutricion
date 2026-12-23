import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

export function LoadingScreen({ message }: { message?: string }) {
  return (
    <View style={styles.container} accessibilityLiveRegion="polite" testID="screen-loading">
      <Logo />
      <ActivityIndicator
        size="large"
        color={colors.primary}
        accessibilityLabel={t('common.loading')}
      />
      <AppText muted>{message ?? t('common.loading')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: colors.background,
  },
});
