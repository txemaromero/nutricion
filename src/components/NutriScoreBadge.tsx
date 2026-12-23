import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { nutriScoreQuality } from '@/i18n/labels';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import type { NutriScoreGrade, ProductNutriScore } from '@/types';

import { AppText } from './AppText';

const GRADES: NutriScoreGrade[] = ['a', 'b', 'c', 'd', 'e'];

type Props = {
  nutriScore: ProductNutriScore;
  testID?: string;
};

/**
 * Nutri-Score A–E with the active letter enlarged, plus the quality in words
 * ("Calidad nutricional: Buena") and a "calculated by the app" mark when the
 * grade does not come from Open Food Facts.
 */
export function NutriScoreBadge({ nutriScore, testID }: Props) {
  const { grade } = nutriScore;
  if (!grade) {
    return (
      <AppText muted testID={testID}>
        {nutriScore.notApplicable ? t('nutriScore.notApplicable') : t('nutriScore.notComputable')}
      </AppText>
    );
  }
  const quality = nutriScoreQuality(grade);
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${t('nutriScore.a11y', { grade: grade.toUpperCase(), quality })}${
        nutriScore.source === 'calculated' ? ` ${t('nutriScore.calculated')}.` : ''
      }`}
      testID={testID}
    >
      <View style={styles.letters}>
        {GRADES.map((g) => {
          const active = g === grade;
          return (
            <View
              key={g}
              style={[
                styles.letter,
                { backgroundColor: active ? colors.nutriScore[g].background : colors.surface },
                active && styles.active,
              ]}
            >
              <AppText
                style={[
                  styles.letterText,
                  { color: active ? colors.nutriScore[g].foreground : colors.textMuted },
                  active && styles.activeText,
                ]}
              >
                {g.toUpperCase()}
              </AppText>
            </View>
          );
        })}
      </View>
      <AppText bold>{t('nutriScore.quality', { value: quality })}</AppText>
      {nutriScore.source === 'calculated' ? (
        <AppText variant="small" muted>
          {t('nutriScore.calculated')}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  letters: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  letter: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  active: {
    width: 48,
    height: 48,
    borderWidth: 3,
    borderColor: colors.text,
    borderRadius: radius.md,
  },
  letterText: { fontSize: fontSize.body, fontWeight: fontWeight.bold },
  activeText: { fontSize: fontSize.title },
});
