import { FunctionsError, httpsCallable } from 'firebase/functions';

import { OffError } from '@/data/off/offClient';
import { makeProduct } from '@/domain/__testUtils__/makeProduct';

import { callLookupProduct, LOOKUP_FUNCTION, toOffError } from './lookupFunction';

jest.mock('firebase/functions', () => ({
  ...jest.requireActual('firebase/functions'),
  httpsCallable: jest.fn(),
}));

const functions = {} as never;
const callable = (impl: () => Promise<unknown>) =>
  jest.mocked(httpsCallable).mockReturnValue(jest.fn(impl) as never);

describe('callLookupProduct', () => {
  it('calls the function with the barcode and validates the answer', async () => {
    const product = makeProduct({ barcode: '3017620422003' });
    callable(async () => ({ data: { status: 'found', source: 'off', product } }));
    await expect(callLookupProduct(functions, '3017620422003')).resolves.toEqual({
      status: 'found',
      source: 'off',
      product,
    });
    expect(httpsCallable).toHaveBeenCalledWith(functions, LOOKUP_FUNCTION);
  });

  it('accepts "not found" and rejects malformed answers', async () => {
    callable(async () => ({ data: { status: 'not_found' } }));
    await expect(callLookupProduct(functions, '8419999999998')).resolves.toEqual({
      status: 'not_found',
    });
    callable(async () => ({ data: { status: 'found', product: { name: 'x' } } }));
    await expect(callLookupProduct(functions, '8419999999998')).rejects.toThrow();
  });

  it('turns function errors into the scanner errors', async () => {
    callable(async () => {
      throw new FunctionsError('unavailable', 'OFF down', { kind: 'server' });
    });
    await expect(callLookupProduct(functions, '90162602')).rejects.toMatchObject({
      name: 'OffError',
      kind: 'server',
    });
  });
});

describe('toOffError', () => {
  it('uses the kind sent by the function', () => {
    const error = toOffError(
      new FunctionsError('resource-exhausted', 'x', { kind: 'rate_limited' }),
    );
    expect(error).toBeInstanceOf(OffError);
    expect(error).toMatchObject({ kind: 'rate_limited' });
  });

  it('maps transport codes when there is no kind', () => {
    expect(toOffError(new FunctionsError('deadline-exceeded', 'x'))).toMatchObject({
      kind: 'timeout',
    });
    expect(toOffError(new FunctionsError('resource-exhausted', 'x'))).toMatchObject({
      kind: 'rate_limited',
    });
    expect(toOffError(new FunctionsError('unavailable', 'x'))).toMatchObject({ kind: 'network' });
  });

  it('leaves other errors untouched', () => {
    const denied = new FunctionsError('unauthenticated', 'x');
    expect(toOffError(denied)).toBe(denied);
    const other = new Error('boom');
    expect(toOffError(other)).toBe(other);
    expect(toOffError(new FunctionsError('internal', 'x', { kind: 'nope' }))).not.toBeInstanceOf(
      OffError,
    );
  });
});
