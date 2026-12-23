import { normalizeOffProduct } from '@/domain/product';
import { loadOffFixture } from '@/domain/product/__fixtures__/loadOffFixture';
import { evaluateSuitability } from '@/domain/suitability/evaluate';
import { SEED_CONDITIONS, SEED_RULES } from '@/domain/suitability/seed';
import type { Product } from '@/types';

import { forSpeech, verdictSpeech } from './verdictSpeech';

function fixture(barcode: string): Product {
  const result = normalizeOffProduct(barcode, loadOffFixture(barcode).body);
  if (!result.found) throw new Error(barcode);
  return result.product;
}

const speak = (barcode: string, conditions: string[]) => {
  const product = fixture(barcode);
  return verdictSpeech(
    product,
    evaluateSuitability(product, conditions, SEED_RULES),
    SEED_CONDITIONS,
  );
};

describe('verdictSpeech', () => {
  it('reads name, verdict, each condition with its reasons and the Nutri-Score', () => {
    const text = speak('3017620422003', ['diabetes']);
    expect(text).toMatch(/^Nutella\. No recomendado para tu perfil\. Diabetes: No recomendado\./);
    expect(text).toContain('Alto contenido en azúcares, más de 22,5 gramos por cada 100 gramos.');
    expect(text).toContain('Nutri-Score E: calidad nutricional baja.');
    expect(text).not.toMatch(/\d g\b|\(|\)/);
  });

  it('skips the general recommendations when they have nothing to say', () => {
    const text = speak('5449000120731', ['diabetes']);
    expect(text).toContain('Diabetes: Apto.');
    expect(text).not.toContain('Recomendaciones generales');
  });

  it('says which data is missing', () => {
    expect(speak('03465653', ['gluten'])).toContain('Faltan datos de: alérgenos, trazas.');
  });
});

describe('forSpeech', () => {
  it('spells out units and additive codes and turns brackets into pauses', () => {
    expect(forSpeech('Contiene aspartamo (E-951)')).toBe('Contiene aspartamo, E 951');
    expect(forSpeech('Sal (más de 0,3 g por 100 g).')).toBe(
      'Sal, más de 0,3 gramos por cada 100 gramos.',
    );
    expect(forSpeech('250 ml, 539 kcal y 12 g')).toBe(
      '250 mililitros, 539 kilocalorías y 12 gramos',
    );
  });
});
