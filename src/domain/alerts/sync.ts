import type { AlertCategory, AlertProduct, FoodAlertWrite } from '@/types';

import { alertAllergens } from './allergens';
import { alertKindOf } from './classify';

/** An alert as AESAN's list shows it. */
export type ListedAlert = {
  id: string;
  url: string;
  title: string;
  publishedAt: Date;
  category: AlertCategory;
};

/** What an alert's own page adds (null when the page does not say it). */
export type AlertPage = {
  title: string;
  publishedAt: Date | null;
  category: AlertCategory | null;
  summary: string;
  products: AlertProduct[];
  distribution?: string;
};

export type AlertSyncDeps = {
  fetchList: () => Promise<ListedAlert[]>;
  fetchAlert: (listed: ListedAlert) => Promise<AlertPage>;
  /** Which of these ids are already stored. */
  knownIds: (ids: string[]) => Promise<Set<string>>;
  save: (alert: FoodAlertWrite) => Promise<void>;
  /** Pause between page reads, to go easy on AESAN's site. */
  pause?: () => Promise<void>;
  /** Most alert pages read in one run. */
  maxNew?: number;
};

export type AlertSyncResult = { listed: number; added: string[]; failed: string[] };

/** The alert as stored: AESAN's texts plus what the app works out from them. */
export function buildAlert(listed: ListedAlert, page: AlertPage): FoodAlertWrite {
  const title = page.title || listed.title;
  const category = page.category ?? listed.category;
  return {
    id: listed.id,
    url: listed.url,
    title,
    publishedAt: page.publishedAt ?? listed.publishedAt,
    category,
    kind: alertKindOf(title),
    allergens: category === 'allergy' ? alertAllergens(title, page.summary) : [],
    summary: page.summary,
    products: page.products,
    ...(page.distribution !== undefined && { distribution: page.distribution }),
  };
}

/**
 * Copies the new AESAN alerts (D-33), run by the syncFoodAlerts Cloud
 * Function. AESAN publishes about two a week, and a published alert does not
 * change: more information or a withdrawal comes as a new page. So only the
 * pages not stored yet are read. One that fails is tried again next run.
 * An empty list means AESAN changed its page: that is an error, never "no
 * alerts".
 */
export async function syncFoodAlerts({
  fetchList,
  fetchAlert,
  knownIds,
  save,
  pause = async () => undefined,
  maxNew = 20,
}: AlertSyncDeps): Promise<AlertSyncResult> {
  const listed = await fetchList();
  if (listed.length === 0) {
    throw new Error('No alerts found on the AESAN list: the page may have changed');
  }
  const known = await knownIds(listed.map((alert) => alert.id));
  const fresh = listed.filter((alert) => !known.has(alert.id)).slice(0, maxNew);
  const added: string[] = [];
  const failed: string[] = [];
  for (const [index, alert] of fresh.entries()) {
    if (index > 0) await pause();
    try {
      await save(buildAlert(alert, await fetchAlert(alert)));
      added.push(alert.id);
    } catch {
      failed.push(alert.id);
    }
  }
  return { listed: listed.length, added, failed };
}
