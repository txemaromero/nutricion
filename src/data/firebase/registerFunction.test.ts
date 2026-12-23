import { FunctionsError, httpsCallable } from 'firebase/functions';

import { makeProduct } from '@/domain/__testUtils__/makeProduct';
import type { UserProductInput } from '@/domain/product/userProduct';

import { callRegisterProduct, REGISTER_FUNCTION } from './registerFunction';

jest.mock('firebase/functions', () => ({
  ...jest.requireActual('firebase/functions'),
  httpsCallable: jest.fn(),
}));

const functions = {} as never;
const input: UserProductInput = {
  barcode: '8419999999998',
  name: 'Galletas',
  allergens: [],
  traces: [],
  labels: [],
  category: 'general',
  nonNutritiveSweeteners: undefined,
  nutriments: { sugars100g: 3, salt100g: undefined },
};

function callable(impl: (data: unknown) => Promise<unknown>) {
  const call = jest.fn(impl);
  jest.mocked(httpsCallable).mockReturnValue(call as never);
  return call;
}

describe('callRegisterProduct', () => {
  it('sends the typed data without undefined fields and validates the answer', async () => {
    const product = makeProduct({ barcode: '8419999999998', source: 'user' });
    const call = callable(async () => ({ data: { status: 'created', product } }));
    await expect(callRegisterProduct(functions, input)).resolves.toEqual({
      status: 'created',
      product,
    });
    expect(httpsCallable).toHaveBeenCalledWith(functions, REGISTER_FUNCTION);
    // The callable would send undefined as null, which the function rejects.
    const sent = call.mock.calls[0]![0] as Record<string, unknown>;
    expect(sent).not.toHaveProperty('nonNutritiveSweeteners');
    expect(sent.nutriments).toEqual({ sugars100g: 3 });
  });

  it('accepts an existing product and rejects malformed answers', async () => {
    const product = makeProduct({ barcode: '8419999999998' });
    callable(async () => ({ data: { status: 'exists', source: 'off', product } }));
    await expect(callRegisterProduct(functions, input)).resolves.toMatchObject({
      status: 'exists',
      source: 'off',
    });
    callable(async () => ({ data: { status: 'created' } }));
    await expect(callRegisterProduct(functions, input)).rejects.toThrow();
  });

  it('turns Open Food Facts problems into OffError, like the scanner', async () => {
    callable(async () => {
      throw new FunctionsError('resource-exhausted', 'busy', { kind: 'rate_limited' });
    });
    await expect(callRegisterProduct(functions, input)).rejects.toMatchObject({
      name: 'OffError',
      kind: 'rate_limited',
    });
    callable(async () => {
      throw new FunctionsError('invalid-argument', 'bad data');
    });
    await expect(callRegisterProduct(functions, input)).rejects.toBeInstanceOf(FunctionsError);
  });
});
