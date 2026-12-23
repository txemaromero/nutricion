import { collection, getDocsFromServer, type Firestore } from 'firebase/firestore';
import type { z } from 'zod';

import {
  conditionSchema,
  recommendationSchema,
  ruleSchema,
  type Condition,
  type Recommendation,
  type Rule,
} from '@/types';

import { timestampsToDates } from './converters';

export type Catalog = {
  conditions: Condition[];
  rules: Rule[];
  recommendations: Recommendation[];
};

/**
 * Reads a catalog collection, skipping (and reporting) invalid documents.
 * From the server: an unreachable backend must be an error, not an empty
 * catalog (see historyRepo).
 */
async function readCollection<T extends z.ZodTypeAny>(
  db: Firestore,
  name: string,
  schema: T,
): Promise<z.infer<T>[]> {
  const snapshot = await getDocsFromServer(collection(db, name));
  const items: z.infer<T>[] = [];
  for (const d of snapshot.docs) {
    const parsed = schema.safeParse({ id: d.id, ...(timestampsToDates(d.data()) as object) });
    if (parsed.success) items.push(parsed.data);
    else console.warn(`Ignoring invalid ${name}/${d.id}`);
  }
  return items;
}

/** conditions, rules and recommendations (read-only for the client). */
export async function fetchCatalog(db: Firestore): Promise<Catalog> {
  const [conditions, rules, recommendations] = await Promise.all([
    readCollection(db, 'conditions', conditionSchema),
    readCollection(db, 'rules', ruleSchema),
    readCollection(db, 'recommendations', recommendationSchema),
  ]);
  return {
    conditions: conditions.filter((c) => c.active).sort((a, b) => a.order - b.order),
    rules: rules.filter((r) => r.active),
    recommendations: recommendations.sort((a, b) => a.order - b.order),
  };
}
