import { FunctionsError, httpsCallable, type Functions } from 'firebase/functions';

import { OffError, type OffErrorKind } from '@/data/off/offClient';
import type { LookupResponse } from '@/domain/product/serverLookup';
import { lookupResponseSchema } from '@/types';

/** Name of the callable Cloud Function (functions/src/index.ts). */
export const LOOKUP_FUNCTION = 'lookupProduct';

const KINDS: readonly OffErrorKind[] = ['network', 'timeout', 'rate_limited', 'server'];

/**
 * The function reports Open Food Facts problems with an HttpsError whose
 * details carry the OffError kind; transport errors only have a code.
 */
export function toOffError(error: unknown): unknown {
  if (!(error instanceof FunctionsError)) return error;
  const kind = (error.details as { kind?: string } | undefined)?.kind;
  if (kind && (KINDS as readonly string[]).includes(kind)) {
    return new OffError(kind as OffErrorKind, error.message);
  }
  switch (error.code) {
    case 'functions/deadline-exceeded':
      return new OffError('timeout', error.message);
    case 'functions/resource-exhausted':
      return new OffError('rate_limited', error.message);
    case 'functions/unavailable':
      return new OffError('network', error.message);
    default:
      return error;
  }
}

/**
 * Asks the `lookupProduct` function for a product. It reads the shared cache,
 * calls Open Food Facts when needed and is the only writer of OFF copies.
 */
export async function callLookupProduct(
  functions: Functions,
  barcode: string,
): Promise<LookupResponse> {
  const call = httpsCallable<{ barcode: string }, unknown>(functions, LOOKUP_FUNCTION);
  let data: unknown;
  try {
    ({ data } = await call({ barcode }));
  } catch (error) {
    throw toOffError(error);
  }
  return lookupResponseSchema.parse(data);
}
