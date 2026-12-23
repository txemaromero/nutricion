import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

import { historyEntrySchema, type HistoryEntry, type HistoryWrite } from '@/types';

import { parseDoc } from './converters';

/*
 * Collection reads go to the server (getDocsFromServer). With the backend
 * unreachable, getDocs answers from the local cache, which on Android is an
 * empty memory cache: an empty "success" would replace the history saved for
 * offline use and hide the error. getDocsFromServer fails instead, so React
 * Query keeps the saved data (verified on the device, 2026-12-15).
 */

const KEEP_NULLS = { keepNulls: ['nutriScoreGrade', 'nutriScoreSource'] };

/** Maximum history entries loaded at once (lists, chart, recalculation). */
export const HISTORY_MAX_ENTRIES = 500;

export const historyCollection = (db: Firestore, uid: string) =>
  collection(db, 'users', uid, 'history');

/**
 * Records a successful scan: first time count = 1; re-scans update the copy
 * and verdicts, bump `scannedAt` and increment `count`.
 *
 * updateDoc replaces top-level fields entirely, so the `verdicts` map never
 * keeps conditions the user no longer has (setDoc with merge would deep-merge
 * it). `mergeFields` + transforms is avoided: the rules emulator fails to
 * evaluate it (verified 2026-12-15).
 */
export async function recordScan(db: Firestore, uid: string, entry: HistoryWrite): Promise<void> {
  const ref = doc(historyCollection(db, uid), entry.barcode);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    await setDoc(ref, { ...entry, scannedAt: serverTimestamp(), count: 1 });
    return;
  }
  await updateDoc(ref, {
    ...entry,
    brand: entry.brand ?? deleteField(),
    imageUrl: entry.imageUrl ?? deleteField(),
    scannedAt: serverTimestamp(),
    count: increment(1),
  });
}

export async function getHistoryEntry(
  db: Firestore,
  uid: string,
  barcode: string,
): Promise<HistoryEntry | null> {
  return parseDoc(
    await getDoc(doc(historyCollection(db, uid), barcode)),
    historyEntrySchema,
    KEEP_NULLS,
  );
}

/**
 * Saves a new evaluation of a scanned product (the user completed its data,
 * D-27) without counting a new scan: date and count stay as they were.
 * Does nothing if the product is not in the history.
 */
export async function reevaluateHistoryEntry(
  db: Firestore,
  uid: string,
  barcode: string,
  evaluation: Pick<HistoryWrite, 'globalVerdict' | 'verdicts' | 'conditionIdsAtScan'>,
): Promise<boolean> {
  const ref = doc(historyCollection(db, uid), barcode);
  if (!(await getDoc(ref)).exists()) return false;
  await updateDoc(ref, {
    globalVerdict: evaluation.globalVerdict,
    verdicts: evaluation.verdicts,
    conditionIdsAtScan: evaluation.conditionIdsAtScan,
  });
  return true;
}

/** Most recent first. `since` limits to scans after that date (chart filters). */
export async function listHistory(
  db: Firestore,
  uid: string,
  { max = HISTORY_MAX_ENTRIES, since }: { max?: number; since?: Date } = {},
): Promise<HistoryEntry[]> {
  const constraints = [
    ...(since ? [where('scannedAt', '>=', since)] : []),
    orderBy('scannedAt', 'desc'),
    limit(max),
  ];
  const snapshot = await getDocsFromServer(query(historyCollection(db, uid), ...constraints));
  return snapshot.docs.map((d) => parseDoc(d, historyEntrySchema, KEEP_NULLS)!);
}

/** Deletes the whole history (account deletion). Batches of up to 400 writes. */
export async function deleteAllHistory(db: Firestore, uid: string): Promise<number> {
  let deleted = 0;
  for (;;) {
    const snapshot = await getDocsFromServer(query(historyCollection(db, uid), limit(400)));
    if (snapshot.empty) return deleted;
    const batch = writeBatch(db);
    snapshot.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deleted += snapshot.size;
  }
}
