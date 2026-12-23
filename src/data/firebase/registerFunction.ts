import { httpsCallable, type Functions } from 'firebase/functions';

import type { RegisterResponse } from '@/domain/product/serverRegistration';
import type { UserProductInput } from '@/domain/product/userProduct';
import { registerResponseSchema } from '@/types';

import { toOffError } from './lookupFunction';

/** Name of the callable Cloud Function (functions/src/index.ts). */
export const REGISTER_FUNCTION = 'registerProduct';

/**
 * Drops undefined fields: the callable would send them as null, which the
 * function rejects (its schema only accepts a value or no field at all).
 */
function withoutUndefined<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

/**
 * Registers a product that Open Food Facts does not know (RF-5) through the
 * `registerProduct` function (D-28): it checks Open Food Facts first and
 * builds the product on the server. If the barcode turns out to have a
 * product already, that one comes back with status "exists".
 * Open Food Facts problems arrive as OffError, as in the scanner.
 */
export async function callRegisterProduct(
  functions: Functions,
  input: UserProductInput,
): Promise<RegisterResponse> {
  const call = httpsCallable<UserProductInput, unknown>(functions, REGISTER_FUNCTION);
  let data: unknown;
  try {
    ({ data } = await call(withoutUndefined(input)));
  } catch (error) {
    throw toOffError(error);
  }
  return registerResponseSchema.parse(data);
}
