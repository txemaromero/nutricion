import { FieldValue, type Firestore } from 'firebase-admin/firestore';

import { timestampsToDates } from '@/data/firebase/converters';
import { storedProductSchema, type Product, type StoredProduct } from '@/types';

/**
 * Shared product cache seen from the server (Admin SDK, which bypasses the
 * security rules): the functions are the only writers of products/{barcode}.
 */
const products = (db: Firestore) => db.collection('products');

/**
 * offMisses/{barcode}: when Open Food Facts last said it did not know a
 * barcode (D-28). Server only: no client can read or write it.
 */
const offMisses = (db: Firestore) => db.collection('offMisses');

/** gRPC status of a create() on a document that already exists. */
const ALREADY_EXISTS = 6;

export async function getCachedProduct(
  db: Firestore,
  barcode: string,
): Promise<StoredProduct | null> {
  const snapshot = await products(db).doc(barcode).get();
  if (!snapshot.exists) return null;
  const parsed = storedProductSchema.safeParse(timestampsToDates(snapshot.data()));
  // An unreadable copy is replaced by a fresh one from Open Food Facts.
  return parsed.success ? parsed.data : null;
}

/** Caches (or refreshes) a product that came from Open Food Facts. */
export async function saveOffCopy(db: Firestore, product: Product): Promise<void> {
  const { createdBy: _ignored, ...data } = product;
  await products(db)
    .doc(product.barcode)
    .set({
      ...data,
      source: 'off',
      fetchedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
}

/**
 * A product registered by a user that OFF still does not know (or knows
 * without nutrition data): ask again in 30 days (D-31).
 */
export async function markUserProductChecked(db: Firestore, barcode: string): Promise<void> {
  await products(db).doc(barcode).update({
    fetchedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function getOffMissDate(db: Firestore, barcode: string): Promise<Date | null> {
  const checkedAt: unknown = (await offMisses(db).doc(barcode).get()).get('checkedAt');
  return checkedAt && typeof (checkedAt as { toDate?: unknown }).toDate === 'function'
    ? (checkedAt as { toDate: () => Date }).toDate()
    : null;
}

export async function saveOffMiss(db: Firestore, barcode: string): Promise<void> {
  await offMisses(db).doc(barcode).set({ checkedAt: FieldValue.serverTimestamp() });
}

/**
 * Creates a product registered by a user, unless the barcode already has one
 * (returns false): the first registration stands. Its "not found" note is no
 * longer needed and goes in the same atomic batch.
 */
export async function createUserProduct(
  db: Firestore,
  product: Product,
  uid: string,
): Promise<boolean> {
  const batch = db.batch();
  batch.create(products(db).doc(product.barcode), {
    ...product,
    source: 'user',
    createdBy: uid,
    fetchedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.delete(offMisses(db).doc(product.barcode));
  try {
    await batch.commit();
    return true;
  } catch (error) {
    if ((error as { code?: unknown }).code === ALREADY_EXISTS) return false;
    throw error;
  }
}
