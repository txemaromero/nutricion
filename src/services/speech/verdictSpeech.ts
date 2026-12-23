import { GENERAL_CONDITION_ID, type SuitabilityResult } from '@/domain/suitability/evaluate';
import { t } from '@/i18n';
import { factLabel, nutriScoreQuality } from '@/i18n/labels';
import type { Condition, Product } from '@/types';

/**
 * Text read aloud for a product (RNF accesibilidad: older users with low
 * vision). Same content as the screen, in speaking order: name, global
 * verdict, each condition with its reasons, and the Nutri-Score.
 */
export function verdictSpeech(
  product: Product,
  evaluation: SuitabilityResult,
  conditions: readonly Pick<Condition, 'id' | 'name'>[],
): string {
  const parts: string[] = [product.name, t(`verdict.global.${evaluation.globalVerdict}`)];

  for (const result of evaluation.results) {
    // As on screen: the general condition only when it has something to say.
    if (result.conditionId === GENERAL_CONDITION_ID && result.verdict === 'APTO') continue;
    const name = conditions.find((c) => c.id === result.conditionId)?.name ?? result.conditionId;
    parts.push(`${name}: ${t(`verdict.${result.verdict}`)}`);
    parts.push(...result.reasons);
    if (result.verdict === 'SIN_DATOS' && result.missingFields.length > 0) {
      parts.push(
        t('product.missingData', { fields: result.missingFields.map(factLabel).join(', ') }),
      );
    }
  }

  const { grade, notApplicable } = product.nutriScore;
  if (grade) {
    parts.push(
      t('speech.nutriScore', {
        grade: grade.toUpperCase(),
        quality: nutriScoreQuality(grade).toLowerCase(),
      }),
    );
  } else if (notApplicable) {
    parts.push(t('nutriScore.notApplicable'));
  }
  return forSpeech(parts.map(sentence).join(' '));
}

const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/**
 * Speech engines read abbreviations badly ("g", "E-951"): spell them out and
 * turn brackets into pauses.
 */
export function forSpeech(text: string): string {
  return text
    .replace(/\s*\(([^)]*)\)/g, ', $1,')
    .replace(/(\d)\s?g por 100 g\b/g, '$1 gramos por cada 100 gramos')
    .replace(/(\d)\s?ml por 100 ml\b/g, '$1 mililitros por cada 100 mililitros')
    .replace(/(\d)\s?kcal\b/g, '$1 kilocalorías')
    .replace(/(\d)\s?ml\b/g, '$1 mililitros')
    .replace(/(\d)\s?g\b/g, '$1 gramos')
    .replace(/\bE-(\d{3,4})\b/g, 'E $1')
    .replace(/,\s*([.,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/,$/, '');
}
