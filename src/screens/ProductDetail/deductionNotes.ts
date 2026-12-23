import type { Deduction } from '@/domain/product/deductions';
import { factLabel } from '@/i18n/labels';
import { t } from '@/i18n';
import { formatGrams } from '@/utils/format';

/**
 * Short sentences explaining the data the evaluation deduced (D-26), one per
 * reason, so a verdict never rests on values the user cannot see.
 */
export function deductionNotes(deductions: readonly Deduction[]): string[] {
  const notes: string[] = [];
  const has = (reason: Deduction['reason']) => deductions.some((d) => d.reason === reason);

  if (has('water')) notes.push(t('product.deduced.water'));
  if (has('noFat')) notes.push(t('product.deduced.noFat'));
  if (has('noCarbohydrates')) notes.push(t('product.deduced.noCarbohydrates'));

  const fatBounds = deductions.filter((d) => d.reason === 'fatTotal');
  if (fatBounds.length > 0) {
    notes.push(
      t('product.deduced.fatTotal', {
        fields: fatBounds.map((d) => factLabel(d.field)).join(' y '),
        value: formatGrams(fatBounds[0]!.value),
      }),
    );
  }
  const sugarBound = deductions.find((d) => d.reason === 'carbohydratesTotal');
  if (sugarBound) {
    notes.push(t('product.deduced.carbohydratesTotal', { value: formatGrams(sugarBound.value) }));
  }
  return notes;
}
