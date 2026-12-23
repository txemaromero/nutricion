import type { Condition, Recommendation, Rule } from '@/types';

import conditionsJson from './conditions.json';
import recommendationsJson from './recommendations.json';
import rulesJson from './rules.json';

/**
 * Seed catalog. Loaded into Firestore by scripts/seed.ts and bundled in the
 * app as an offline fallback. Validated against the zod schemas in tests.
 */
export const SEED_CONDITIONS = conditionsJson as Condition[];
export const SEED_RULES = rulesJson as unknown as Rule[];
export const SEED_RECOMMENDATIONS = recommendationsJson as Recommendation[];
