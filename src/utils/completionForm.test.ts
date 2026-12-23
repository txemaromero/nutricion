import {
  completionFormSchema,
  completionToForm,
  toCompletionWrite,
  type CompletionForm,
} from './completionForm';

const empty: CompletionForm = completionToForm(undefined);
const messages = (values: Partial<CompletionForm>) =>
  completionFormSchema()
    .safeParse({ ...empty, ...values })
    .error?.issues.map((i) => i.message);

describe('completion form', () => {
  it('starts with every question unanswered', () => {
    expect(empty).toEqual({
      sugars: '',
      saturatedFat: '',
      salt: '',
      ingredientsText: '',
      allergensMode: 'unknown',
      allergens: [],
      tracesMode: 'unknown',
      traces: [],
    });
  });

  it('keeps unanswered allergen questions unknown, never "none"', () => {
    expect(toCompletionWrite('8410000000009', { ...empty, sugars: '0,3' })).toEqual({
      barcode: '8410000000009',
      nutriments: { sugars100g: 0.3 },
    });
    expect(
      toCompletionWrite('8410000000009', {
        ...empty,
        allergensMode: 'some',
        allergens: ['en:gluten', 'en:gluten'],
        tracesMode: 'none',
        traces: ['en:milk'],
        ingredientsText: '  Agua, malta de cebada  ',
      }),
    ).toEqual({
      barcode: '8410000000009',
      nutriments: {},
      allergens: ['en:gluten'],
      traces: [],
      ingredientsText: 'Agua, malta de cebada',
    });
  });

  it('asks for at least one datum and one allergen when "indica estos"', () => {
    expect(messages({})).toEqual(['Rellena al menos un dato']);
    expect(messages({ allergensMode: 'some' })).toContain('Marca al menos uno o elige otra opción');
    expect(messages({ salt: 'mucha' })).toContain('Escribe un número, por ejemplo 12,5');
    expect(messages({ tracesMode: 'none' })).toBeUndefined();
  });

  it('turns a saved completion back into the form', () => {
    expect(
      completionToForm({
        barcode: '8410000000009',
        nutriments: { salt100g: 0.05 },
        allergens: ['en:gluten'],
        traces: [],
        updatedAt: new Date(),
      }),
    ).toMatchObject({
      salt: '0,05',
      allergensMode: 'some',
      allergens: ['en:gluten'],
      tracesMode: 'none',
    });
  });
});
