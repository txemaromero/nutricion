import {
  collection,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  type Firestore,
} from 'firebase/firestore';

import { foodAlertSchema, type FoodAlert } from '@/types';

import { parseDoc } from './converters';

/** Recent AESAN alerts (D-33), newest first. Written only by the syncFoodAlerts function. */
export async function listRecentAlerts(db: Firestore, max = 50): Promise<FoodAlert[]> {
  // From the server, like the history: an empty cache must not look like "no alerts".
  const snapshot = await getDocsFromServer(
    query(collection(db, 'foodAlerts'), orderBy('publishedAt', 'desc'), limit(max)),
  );
  return snapshot.docs
    .map((d) => parseDoc(d, foodAlertSchema))
    .filter((alert): alert is FoodAlert => alert !== null);
}
