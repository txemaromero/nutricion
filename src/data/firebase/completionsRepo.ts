import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

import { productCompletionSchema, type CompletionWrite, type ProductCompletion } from '@/types';

import { parseDoc } from './converters';

/** users/{uid}/completions: data each user copied from the packaging (D-27). */
export const completionsCollection = (db: Firestore, uid: string) =>
  collection(db, 'users', uid, 'completions');

/** All of a user's completions (a handful): one read, kept by React Query. */
export async function listCompletions(db: Firestore, uid: string): Promise<ProductCompletion[]> {
  // From the server, like the history: an empty cache must not look like "none".
  const snapshot = await getDocsFromServer(completionsCollection(db, uid));
  return snapshot.docs.map((d) => parseDoc(d, productCompletionSchema)!);
}

export async function saveCompletion(
  db: Firestore,
  uid: string,
  completion: CompletionWrite,
): Promise<void> {
  await setDoc(doc(completionsCollection(db, uid), completion.barcode), {
    ...completion,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCompletion(db: Firestore, uid: string, barcode: string): Promise<void> {
  await deleteDoc(doc(completionsCollection(db, uid), barcode));
}

/** Account deletion (GDPR). Batches of up to 400 writes. */
export async function deleteAllCompletions(db: Firestore, uid: string): Promise<number> {
  let deleted = 0;
  for (;;) {
    const snapshot = await getDocsFromServer(query(completionsCollection(db, uid), limit(400)));
    if (snapshot.empty) return deleted;
    const batch = writeBatch(db);
    snapshot.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deleted += snapshot.size;
  }
}
