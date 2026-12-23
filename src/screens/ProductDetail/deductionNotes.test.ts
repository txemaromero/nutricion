import { deductionNotes } from './deductionNotes';

describe('deductionNotes', () => {
  it('writes one sentence per reason', () => {
    expect(
      deductionNotes([
        { field: 'nutriments.sugars100g', kind: 'value', value: 0, reason: 'water' },
        { field: 'nutriments.fat100g', kind: 'value', value: 0, reason: 'water' },
        { field: 'nutriments.sugars100g', kind: 'value', value: 0, reason: 'noCarbohydrates' },
      ]),
    ).toEqual([
      'Es agua: no tiene azúcares, grasas ni alcohol.',
      'No tiene hidratos de carbono, así que tampoco azúcares.',
    ]);
  });

  it('explains limits with the total', () => {
    const notes = deductionNotes([
      { field: 'nutriments.saturatedFat100g', kind: 'max', value: 1.5, reason: 'fatTotal' },
      { field: 'nutriments.transFat100g', kind: 'max', value: 1.5, reason: 'fatTotal' },
      { field: 'nutriments.sugars100g', kind: 'max', value: 3, reason: 'carbohydratesTotal' },
      { field: 'nutriments.saturatedFat100g', kind: 'value', value: 0, reason: 'noFat' },
    ]);
    expect(notes).toEqual([
      'No tiene grasas, así que tampoco grasas saturadas ni trans.',
      expect.stringMatching(
        /^No consta el dato de grasas saturadas y grasas trans, pero no puede superar las grasas totales \(1[,.]5 g\)\.$/,
      ),
      expect.stringMatching(
        /^No consta el dato de azúcares, pero no puede superar los hidratos de carbono \(3 g\)\.$/,
      ),
    ]);
    expect(deductionNotes([])).toEqual([]);
  });
});
