import type { Product, StoredProduct } from '@/types';

import { isRecentOffMiss } from './cachePolicy';
import { toPublicProduct, type LookupSource, type OffAnswer } from './serverLookup';
import { buildUserProduct, type UserProductInput } from './userProduct';

/** Response of the `registerProduct` Cloud Function (also its client contract). */
export type RegisterResponse =
  | { status: 'created'; product: Product }
  | { status: 'exists'; source: LookupSource; product: Product };

export type ServerRegisterDeps = {
  getCached: (barcode: string) => Promise<StoredProduct | null>;
  /** Last time Open Food Facts said it did not know the barcode (lookupOnServer). */
  getMissDate: (barcode: string) => Promise<Date | null>;
  fetchOff: (barcode: string) => Promise<OffAnswer>;
  saveOff: (product: Product) => Promise<void>;
  /** Creates the user product; false if the barcode got a product meanwhile. */
  createUserProduct: (product: Product) => Promise<boolean>;
  now?: () => Date;
};

/** Thrown when the barcode is taken but its product cannot be read (corrupt copy). */
export class RegistrationConflictError extends Error {
  constructor() {
    super('The barcode already has a product that cannot be read');
    this.name = 'RegistrationConflictError';
  }
}

/**
 * Server side of RF-5, run by the `registerProduct` Cloud Function
 * (docs/DECISIONES.md D-28). The shared cache is what every user's verdicts
 * come from, so a product is registered only if nobody knows it:
 * - a barcode already in the cache (OFF copy or user product) is not replaced;
 * - Open Food Facts is asked, unless it said "not found" a moment ago. If it
 *   knows the product, its data is cached and returned instead. If it cannot
 *   answer, the error goes back to the user: nothing is registered unchecked.
 * - The product and its Nutri-Score are built here from what the user typed,
 *   so a client cannot store a made-up grade.
 * - Only the first registration of a barcode stands (created atomically).
 */
export async function registerOnServer(
  input: UserProductInput,
  {
    getCached,
    getMissDate,
    fetchOff,
    saveOff,
    createUserProduct,
    now = () => new Date(),
  }: ServerRegisterDeps,
): Promise<RegisterResponse> {
  const { barcode } = input;
  const existing = async (): Promise<RegisterResponse | null> => {
    const cached = await getCached(barcode);
    if (!cached) return null;
    return {
      status: 'exists',
      source: cached.source === 'user' ? 'user' : 'cache',
      product: toPublicProduct(cached),
    };
  };

  const before = await existing();
  if (before) return before;

  if (!isRecentOffMiss(await getMissDate(barcode), now())) {
    const answer = await fetchOff(barcode);
    if (answer.status === 'found') {
      const product = toPublicProduct(answer.product);
      await saveOff(product);
      return { status: 'exists', source: 'off', product };
    }
  }

  const product = buildUserProduct(input);
  if (await createUserProduct(product)) return { status: 'created', product };

  // Someone else registered (or looked up) the barcode meanwhile: theirs stands.
  const after = await existing();
  if (after) return after;
  throw new RegistrationConflictError();
}
