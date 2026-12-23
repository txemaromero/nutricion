import { FieldValue, type Firestore } from 'firebase-admin/firestore';

import type { FoodAlertWrite } from '@/types';

/**
 * foodAlerts/{id}: AESAN food alerts copied by syncFoodAlerts (D-33).
 * Written only here (Admin SDK); clients read them (firestore.rules).
 */
const alerts = (db: Firestore) => db.collection('foodAlerts');

/** Which of these alert ids are stored already. */
export async function knownAlertIds(db: Firestore, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const snapshots = await db.getAll(...ids.map((id) => alerts(db).doc(id)));
  return new Set(snapshots.filter((s) => s.exists).map((s) => s.id));
}

export async function saveAlert(db: Firestore, alert: FoodAlertWrite): Promise<void> {
  await alerts(db)
    .doc(alert.id)
    .set({ ...alert, fetchedAt: FieldValue.serverTimestamp() });
}
