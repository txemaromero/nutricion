/**
 * Copies the current AESAN food alerts into the Firestore emulator, as the
 * syncFoodAlerts Cloud Function does every 6 hours in the real project
 * (D-33). The emulator does not run scheduled functions.
 *
 *   npm run alerts:sync      (with the emulators running)
 *
 * Reads AESAN's public pages (reuse allowed citing the source and date).
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

import { AESAN_LIST_PATH, alertPath, fetchAesanPage } from '../src/data/aesan/aesanClient';
import { parseAlertList, parseAlertPage } from '../src/data/aesan/parseAesan';
import { syncFoodAlerts } from '../src/domain/alerts/sync';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

async function main(): Promise<void> {
  initializeApp({ projectId: 'demo-nutricion' });
  const db = getFirestore();
  const alerts = db.collection('foodAlerts');
  const result = await syncFoodAlerts({
    fetchList: async () => parseAlertList(await fetchAesanPage(AESAN_LIST_PATH)),
    fetchAlert: async (listed) => parseAlertPage(await fetchAesanPage(alertPath(listed.id))),
    knownIds: async (ids) => {
      const snapshots = await db.getAll(...ids.map((id) => alerts.doc(id)));
      return new Set(snapshots.filter((s) => s.exists).map((s) => s.id));
    },
    save: async (alert) => {
      await alerts.doc(alert.id).set({ ...alert, fetchedAt: FieldValue.serverTimestamp() });
    },
    pause: () => new Promise((resolve) => setTimeout(resolve, 1000)),
  });
  console.log(
    `AESAN: ${result.listed} listed, ${result.added.length} added, ${result.failed.length} failed.`,
  );
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
