import type { NutriScoreGrade, Verdict } from '@/types';

import { t } from './index';

/**
 * Labels for keys that contain i18next separators ("en:milk",
 * "nutriments.sugars100g"): the dictionaries are read as objects.
 */

/** "en:sesame-seeds" → "Sesame seeds" (fallback for tags without translation). */
export function humanizeTag(tag: string): string {
  const text = tag
    .replace(/^[a-z]{2}:/, '')
    .replace(/-/g, ' ')
    .trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function allergenLabel(tag: string): string {
  const labels = t('allergens', { returnObjects: true }) as Record<string, string>;
  return labels[tag] ?? humanizeTag(tag);
}

export function factLabel(field: string): string {
  const labels = t('facts', { returnObjects: true }) as Record<string, string>;
  return labels[field] ?? field;
}

export function verdictLabel(verdict: Verdict): string {
  return t(`verdict.${verdict}`);
}

export function nutriScoreQuality(grade: NutriScoreGrade): string {
  if (grade === 'a' || grade === 'b') return t('nutriScore.good');
  if (grade === 'c') return t('nutriScore.medium');
  return t('nutriScore.low');
}
