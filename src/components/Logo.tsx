import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G } from 'react-native-svg';

import { t } from '@/i18n';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { AppText } from './AppText';

type Props = {
  size?: number;
  showName?: boolean;
};

/** Placeholder logo: two interlaced loops (same artwork as assets/logo.svg). */
export function Logo({ size = 72, showName = true }: Props) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('app.name')}
    >
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <G fill="none" strokeWidth={9} strokeLinecap="round">
          <Ellipse
            cx={60}
            cy={60}
            rx={22}
            ry={44}
            stroke={colors.primary}
            transform="rotate(-32 60 60)"
          />
          <Ellipse
            cx={60}
            cy={60}
            rx={22}
            ry={44}
            stroke={colors.button}
            transform="rotate(32 60 60)"
          />
        </G>
      </Svg>
      {showName ? (
        <AppText style={styles.name} importantForAccessibility="no">
          {t('app.name')}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.xs },
  name: { color: colors.button, fontSize: fontSize.small, fontWeight: fontWeight.medium },
});
