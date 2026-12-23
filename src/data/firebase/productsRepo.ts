import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

import { storedProductSchema, type StoredProduct } from '@/types';

import { parseDoc } from './converters';

const productRef = (db: Firestore, barcode: string) => doc(db, 'products', barcode);

/**
 * Reads the shared product cache. Only the Cloud Functions write it
 * (firestore.rules): `lookupProduct` caches Open Food Facts copies and
 * `registerProduct` saves the products users register (D-28).
 */
export async function getProduct(db: Firestore, barcode: string): Promise<StoredProduct | null> {
  return parseDoc(await getDoc(productRef(db, barcode)), storedProductSchema);
}

/**
 * Account deletion (GDPR): removes the creator id from the user's products,
 * the only change the rules let a client make to products/{barcode}.
 */
export async function anonymizeUserProducts(db: Firestore, uid: string): Promise<number> {
  // From the server: offline, an empty cache would skip the anonymisation.
  const snapshot = await getDocsFromServer(
    query(collection(db, 'products'), where('createdBy', '==', uid)),
  );
  await Promise.all(
    snapshot.docs.map((d) =>
      updateDoc(d.ref, { createdBy: deleteField(), updatedAt: serverTimestamp() }),
    ),
  );
  return snapshot.size;
}
