import type { Firestore } from 'firebase-admin/firestore';

import conditions from '../src/domain/suitability/seed/conditions.json';
import recommendations from '../src/domain/suitability/seed/recommendations.json';
import rules from '../src/domain/suitability/seed/rules.json';
import { conditionSchema, recommendationSchema, ruleSchema } from '../src/types/catalog';

type SeedItem = { id: string } & Record<string, unknown>;

export type SeedReport = Record<
  'conditions' | 'rules' | 'recommendations',
  {
    written: number;
    pruned: number;
  }
>;

function validate<T>(name: string, items: unknown[], parse: (x: unknown) => T): T[] {
  return items.map((item, i) => {
    try {
      return parse(item);
    } catch (error) {
      throw new Error(`Invalid ${name}[${i}]: ${(error as Error).message}`);
    }
  });
}

async function writeCollection(
  db: Firestore,
  name: string,
  items: SeedItem[],
  prune: boolean,
): Promise<{ written: number; pruned: number }> {
  const batch = db.batch();
  for (const { id, ...data } of items) {
    batch.set(db.collection(name).doc(id), data);
  }
  let pruned = 0;
  if (prune) {
    const ids = new Set(items.map((i) => i.id));
    for (const ref of await db.collection(name).listDocuments()) {
      if (!ids.has(ref.id)) {
        batch.delete(ref);
        pruned += 1;
      }
    }
  }
  await batch.commit();
  return { written: items.length, pruned };
}

/**
 * Validates the seed JSON with the zod schemas and writes it with the Admin
 * SDK (catalog collections are read-only for clients).
 */
export async function seedCatalog(
  db: Firestore,
  { prune = false }: { prune?: boolean } = {},
): Promise<SeedReport> {
  const validConditions = validate('conditions', conditions, (x) => conditionSchema.parse(x));
  const validRules = validate('rules', rules, (x) => ruleSchema.parse(x));
  const validRecommendations = validate('recommendations', recommendations, (x) =>
    recommendationSchema.parse(x),
  );
  return {
    conditions: await writeCollection(db, 'conditions', validConditions, prune),
    rules: await writeCollection(db, 'rules', validRules as SeedItem[], prune),
    recommendations: await writeCollection(db, 'recommendations', validRecommendations, prune),
  };
}
