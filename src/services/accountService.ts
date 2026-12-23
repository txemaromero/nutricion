import { deleteUser, type User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';

import { deleteAllCompletions } from '@/data/firebase/completionsRepo';
import { deleteAllHistory } from '@/data/firebase/historyRepo';
import { anonymizeUserProducts } from '@/data/firebase/productsRepo';
import { deleteFolder } from '@/data/firebase/storageRepo';
import { deleteUserProfile } from '@/data/firebase/usersRepo';

export type AccountServices = { db: Firestore; storage: FirebaseStorage };

/**
 * Deletes the account and the user's data (GDPR right to erasure):
 * 1. re-authenticate first, so the final deleteUser cannot fail half-way;
 * 2. history and the data completed from packagings (D-27), 3. anonymise
 * registered products, 4. avatar files, 5. profile document, 6. the
 * Firebase Auth account.
 * Everything runs on the client (Cloud Functions would need extra setup).
 */
export async function deleteAccount(
  user: User,
  { db, storage }: AccountServices,
  reauthenticate: () => Promise<void>,
): Promise<void> {
  await reauthenticate();
  await deleteAllHistory(db, user.uid);
  await deleteAllCompletions(db, user.uid);
  await anonymizeUserProducts(db, user.uid);
  await deleteFolder(storage, `avatars/${user.uid}`);
  await deleteUserProfile(db, user.uid);
  await deleteUser(user);
}
