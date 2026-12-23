import { deduceNutriments } from './deductions';

describe('deduceNutriments', () => {
  it('treats plain water as having no fat, sugars or alcohol, but keeps salt unknown', () => {
    const { nutriments, deductions, upperBounds } = deduceNutriments({
      nutriments: { energyKcal100g: 0 },
      isWater: true,
    });
    expect(nutriments).toMatchObject({
      fat100g: 0,
      saturatedFat100g: 0,
      transFat100g: 0,
      carbohydrates100g: 0,
      sugars100g: 0,
      alcohol100g: 0,
    });
    expect(nutriments.salt100g).toBeUndefined();
    expect(deductions.every((d) => d.kind === 'value' && d.reason === 'water')).toBe(true);
    expect(upperBounds).toEqual({});
  });

  it('never replaces stated values', () => {
    const { nutriments, deductions } = deduceNutriments({
      nutriments: { sugars100g: 1.2 },
      isWater: true,
    });
    expect(nutriments.sugars100g).toBe(1.2);
    expect(deductions.map((d) => d.field)).not.toContain('nutriments.sugars100g');
  });

  it('derives zero parts from zero totals', () => {
    const { nutriments, deductions } = deduceNutriments({
      nutriments: { fat100g: 0, carbohydrates100g: 0 },
    });
    expect(nutriments).toMatchObject({ saturatedFat100g: 0, transFat100g: 0, sugars100g: 0 });
    expect(deductions).toEqual([
      { field: 'nutriments.saturatedFat100g', kind: 'value', value: 0, reason: 'noFat' },
      { field: 'nutriments.transFat100g', kind: 'value', value: 0, reason: 'noFat' },
      { field: 'nutriments.sugars100g', kind: 'value', value: 0, reason: 'noCarbohydrates' },
    ]);
  });

  it('limits unknown parts by their totals', () => {
    const { nutriments, upperBounds, deductions } = deduceNutriments({
      nutriments: { fat100g: 2, carbohydrates100g: 3 },
    });
    expect(nutriments.saturatedFat100g).toBeUndefined();
    expect(upperBounds).toEqual({
      'nutriments.saturatedFat100g': 2,
      'nutriments.transFat100g': 2,
      'nutriments.sugars100g': 3,
    });
    expect(deductions.filter((d) => d.kind === 'max')).toHaveLength(3);
  });

  it('deduces nothing without totals', () => {
    expect(deduceNutriments({ nutriments: {} })).toEqual({
      nutriments: {},
      deductions: [],
      upperBounds: {},
    });
  });
});
