import type { Product, Rule, RuleVerdict, Verdict } from '@/types';

import type { Deduction } from '../product/deductions';
import { buildFacts, type ProductFacts } from '../product/facts';

import { evaluateExpression } from './expression';
import { compareVerdicts, worstVerdict } from './severity';

/** Condition that applies to every user (e.g. ultra-processed foods). */
export const GENERAL_CONDITION_ID = 'general';

export type RuleOutcome = (
  | { ruleId: string; status: 'triggered'; verdict: RuleVerdict; missing: string[] }
  | { ruleId: string; status: 'passed'; missing: string[] }
  | { ruleId: string; status: 'missing'; missing: string[] }
) & {
  /** Unknown fields decided through their upper bound. */
  bounded: string[];
};

export type ConditionResult = {
  conditionId: string;
  verdict: Verdict;
  /** Reasons of the triggered rules, most severe first. */
  reasons: string[];
  ruleIds: string[];
  recommendationIds: string[];
  /** Fact fields that were needed but unknown. */
  missingFields: string[];
  /** Unknown fields that were decided through their upper bound. */
  boundedFields: string[];
};

export type SuitabilityResult = {
  globalVerdict: Verdict;
  results: ConditionResult[];
  /**
   * Deduced values (always) and upper bounds that decided a rule: what the
   * product detail explains, so the verdict never rests on hidden data.
   */
  deductions: Deduction[];
};

/**
 * Evaluates one rule. If the `when` data is missing the rule is SIN_DATOS
 * (never APTO). An `unless` exception that cannot be checked does not cancel
 * the rule (conservative choice).
 */
export function evaluateRule(rule: Rule, facts: ProductFacts): RuleOutcome {
  const when = evaluateExpression(rule.when, facts);
  const bounded = when.bounded ?? [];
  if (when.value === 'missing')
    return { ruleId: rule.id, status: 'missing', missing: when.missing, bounded };
  if (when.value === false) return { ruleId: rule.id, status: 'passed', missing: [], bounded };
  if (rule.unless) {
    const unless = evaluateExpression(rule.unless, facts);
    if (unless.value === true) {
      const all = [...new Set([...bounded, ...(unless.bounded ?? [])])];
      return { ruleId: rule.id, status: 'passed', missing: [], bounded: all };
    }
  }
  return { ruleId: rule.id, status: 'triggered', verdict: rule.verdict, missing: [], bounded };
}

export function evaluateCondition(
  conditionId: string,
  rules: readonly Rule[],
  facts: ProductFacts,
): ConditionResult {
  const conditionRules = rules.filter((r) => r.conditionId === conditionId && r.active !== false);
  const outcomes = conditionRules.map((rule) => ({ rule, outcome: evaluateRule(rule, facts) }));

  const triggered = outcomes
    .filter(({ outcome }) => outcome.status === 'triggered')
    .sort((a, b) => compareVerdicts(b.rule.verdict, a.rule.verdict));
  const missingFields = [...new Set(outcomes.flatMap(({ outcome }) => outcome.missing))];
  const boundedFields = [...new Set(outcomes.flatMap(({ outcome }) => outcome.bounded))];

  let verdict: Verdict;
  if (triggered.length > 0) {
    verdict = worstVerdict(triggered.map(({ rule }) => rule.verdict));
  } else if (
    conditionRules.length === 0 ||
    outcomes.some(({ outcome }) => outcome.status === 'missing')
  ) {
    verdict = 'SIN_DATOS';
  } else {
    verdict = 'APTO';
  }

  return {
    conditionId,
    verdict,
    reasons: triggered.map(({ rule }) => rule.reason),
    ruleIds: triggered.map(({ rule }) => rule.id),
    recommendationIds: [
      ...new Set(
        triggered.flatMap(({ rule }) => (rule.recommendationId ? [rule.recommendationId] : [])),
      ),
    ],
    missingFields,
    boundedFields,
  };
}

/**
 * Evaluates a product for the user's conditions (plus the general condition)
 * and returns one result per condition and the global verdict (the worst).
 */
export function evaluateSuitability(
  product: Product,
  conditionIds: readonly string[],
  rules: readonly Rule[],
  options: { includeGeneral?: boolean } = {},
): SuitabilityResult {
  const { includeGeneral = true } = options;
  const facts = buildFacts(product);
  const ids = [...new Set(conditionIds)].filter((id) => id !== GENERAL_CONDITION_ID);
  if (includeGeneral) ids.push(GENERAL_CONDITION_ID);

  const results = ids.map((id) => evaluateCondition(id, rules, facts));
  const usedBounds = new Set(results.flatMap((r) => r.boundedFields));
  return {
    globalVerdict: worstVerdict(results.map((r) => r.verdict)),
    results,
    deductions: facts.deductions.filter((d) => d.kind === 'value' || usedBounds.has(d.field)),
  };
}
