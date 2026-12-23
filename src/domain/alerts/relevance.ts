import type { FoodAlert, Rule, RuleExpression } from '@/types';

const ALLERGEN_FIELDS = new Set(['allergens', 'traces']);

function allergenTags(expression: RuleExpression | undefined): string[] {
  if (!expression) return [];
  if ('all' in expression) return expression.all.flatMap(allergenTags);
  if ('any' in expression) return expression.any.flatMap(allergenTags);
  if (!ALLERGEN_FIELDS.has(expression.field) || !Array.isArray(expression.value)) return [];
  return expression.value.filter((v): v is string => typeof v === 'string');
}

/**
 * Allergen tags the user's conditions look for, read from the rule catalog
 * (rules on `allergens` or `traces`): a new allergy added to the catalog
 * gets its alerts without a new app version.
 */
export function allergensOfConditions(
  conditionIds: readonly string[],
  rules: readonly Rule[],
): Set<string> {
  const ids = new Set(conditionIds);
  return new Set(
    rules.filter((r) => r.active && ids.has(r.conditionId)).flatMap((r) => allergenTags(r.when)),
  );
}

/**
 * The alerts for a user (D-33), worked out on the phone so that the
 * conditions never leave it:
 * - alerts for the whole population, to everyone;
 * - allergy alerts, to whoever has one of their allergens or intolerances.
 *   One whose allergen could not be read goes to everyone with an allergy or
 *   intolerance: a warning too many is better than a missing one;
 * - food supplement alerts are out of scope.
 * Newest first.
 */
export function alertsForProfile(
  alerts: readonly FoodAlert[],
  conditionIds: readonly string[],
  rules: readonly Rule[],
): FoodAlert[] {
  const wanted = allergensOfConditions(conditionIds, rules);
  return alerts
    .filter((alert) => {
      if (alert.category === 'general') return true;
      if (alert.category !== 'allergy' || wanted.size === 0) return false;
      return alert.allergens.length === 0 || alert.allergens.some((tag) => wanted.has(tag));
    })
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

/** Alerts not seen yet (ids the app remembers on the device). */
export function unseenAlerts(
  alerts: readonly FoodAlert[],
  seenIds: ReadonlySet<string>,
): FoodAlert[] {
  return alerts.filter((alert) => !seenIds.has(alert.id));
}
