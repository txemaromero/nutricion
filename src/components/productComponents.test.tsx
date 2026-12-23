import { fireEvent, render, screen } from '@testing-library/react-native';

import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import { trafficLight } from '@/domain/product/trafficLight';
import {
  allergenLabel,
  factLabel,
  humanizeTag,
  nutriScoreQuality,
  verdictLabel,
} from '@/i18n/labels';
import { formatEnergy, formatGrams } from '@/utils/format';

import { NutriScoreBadge } from './NutriScoreBadge';
import { ProductImage } from './ProductImage';
import { ProductResultCard } from './ProductResultCard';
import { VerdictBadge } from './VerdictBadge';

describe('trafficLight (FSA)', () => {
  it.each([
    ['sugars', 5, false, 'low'],
    ['sugars', 5.1, false, 'medium'],
    ['sugars', 22.5, false, 'medium'],
    ['sugars', 22.6, false, 'high'],
    ['salt', 0.3, false, 'low'],
    ['salt', 1.6, false, 'high'],
    ['saturatedFat', 1.6, false, 'medium'],
    ['fat', 17.6, false, 'high'],
    ['sugars', 11.3, true, 'high'],
    ['sugars', 2.5, true, 'low'],
  ] as const)('%s %d (drink: %s) → %s', (nutrient, value, drink, level) => {
    expect(trafficLight(nutrient, value, drink)).toBe(level);
  });

  it('returns undefined without data', () => {
    expect(trafficLight('salt', undefined)).toBeUndefined();
    expect(trafficLight('salt', Number.NaN)).toBeUndefined();
  });
});

describe('labels and formatting', () => {
  it('translates allergens and falls back to a readable tag', () => {
    expect(allergenLabel('en:milk')).toBe('Leche');
    expect(allergenLabel('en:sulphur-dioxide-and-sulphites')).toBe('Sulfitos');
    expect(allergenLabel('fr:moutarde-de-dijon')).toBe('Moutarde de dijon');
    expect(humanizeTag('en:sesame-seeds')).toBe('Sesame seeds');
  });

  it('labels facts, verdicts and Nutri-Score quality', () => {
    expect(factLabel('nutriments.sugars100g')).toBe('azúcares');
    expect(factLabel('unknown.field')).toBe('unknown.field');
    expect(verdictLabel('PRECAUCION')).toBe('Precaución');
    expect(['a', 'b', 'c', 'd', 'e'].map((g) => nutriScoreQuality(g as 'a'))).toEqual([
      'Buena',
      'Buena',
      'Media',
      'Baja',
      'Baja',
    ]);
  });

  it('formats amounts with a Spanish decimal comma', () => {
    expect(formatGrams(56.3)).toBe('56,3 g');
    expect(formatGrams(0.107)).toBe('0,1 g');
    expect(formatEnergy(undefined, undefined)).toBeUndefined();
    expect(formatEnergy(96, undefined)).toBe('96 kcal');
  });
});

describe('VerdictBadge', () => {
  it.each([
    ['APTO', 'chip', 'Apto'],
    ['PRECAUCION', 'chip', 'Precaución'],
    ['NO_RECOMENDADO', 'global', 'No recomendado para tu perfil'],
    ['SIN_DATOS', 'global', 'Faltan datos para evaluarlo'],
  ] as const)('%s (%s) reads "%s" (icon + text + colour)', async (verdict, variant, label) => {
    await render(<VerdictBadge verdict={verdict} variant={variant} testID="v" />);
    expect(screen.getByTestId('v')).toHaveAccessibleName(label);
    expect(screen.getByText(label)).toBeOnTheScreen();
  });
});

describe('NutriScoreBadge', () => {
  it('highlights the grade and describes it in words', async () => {
    await render(<NutriScoreBadge nutriScore={{ grade: 'd', source: 'off' }} testID="ns" />);
    expect(screen.getByTestId('ns')).toHaveAccessibleName(
      'Nutri-Score D. Calidad nutricional Baja.',
    );
    expect(screen.getByText('Calidad nutricional: Baja')).toBeOnTheScreen();
    expect(screen.queryByText('Calculado por la app')).toBeNull();
  });

  it('marks grades calculated by the app', async () => {
    await render(<NutriScoreBadge nutriScore={{ grade: 'a', source: 'calculated' }} testID="ns" />);
    expect(screen.getByText('Calculado por la app')).toBeOnTheScreen();
    expect(screen.getByTestId('ns')).toHaveAccessibleName(/Calculado por la app/);
  });

  it('explains when there is no grade', async () => {
    const { rerender } = await render(
      <NutriScoreBadge nutriScore={{ source: 'off', notApplicable: true }} />,
    );
    expect(screen.getByText('Nutri-Score no aplicable a este tipo de producto')).toBeOnTheScreen();
    await rerender(<NutriScoreBadge nutriScore={{ source: 'calculated' }} />);
    expect(screen.getByText('Nutri-Score no calculable: faltan datos')).toBeOnTheScreen();
  });
});

describe('ProductResultCard and ProductImage', () => {
  it('summarises the product and opens the detail', async () => {
    const onPress = jest.fn();
    await render(
      <ProductResultCard
        product={makeProduct({ name: 'Galletas', brand: 'Marca', quantity: '200 g' })}
        verdict="PRECAUCION"
        onPress={onPress}
      />,
    );
    // Its name is what it shows (WCAG 2.5.3: label in name), "Ver detalle" included.
    const card = screen.getByRole('button', { name: /Galletas.*precaución.*Ver detalle/is });
    expect(screen.getByText('Marca · 200 g')).toBeOnTheScreen();
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
  });

  it('shows a placeholder without a photo', async () => {
    const { toJSON } = await render(<ProductImage />);
    expect(toJSON()).toBeTruthy();
  });
});
