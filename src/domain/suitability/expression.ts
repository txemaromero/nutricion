import type { Comparison, RuleExpression } from '@/types';

/** Three-valued logic: a rule can be true, false, or impossible to decide. */
export type TriState = true | false | 'missing';

export type ExpressionOutcome = {
  value: TriState;
  /** Fields whose absence made the outcome "missing". */
  missing: string[];
  /** Unknown fields decided through their upper bound (e.g. sugars ≤ carbohydrates). */
  bounded?: string[];
};

/** Reads a dot path ("nutriments.sugars100g") from a plain object. */
export function getField(source: unknown, path: string): unknown {
  let current: unknown = source;
  for (const key of path.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

const isAbsent = (value: unknown): boolean => value === undefined || value === null;

const asList = (value: Comparison['value']): unknown[] =>
  Array.isArray(value) ? value : value === undefined ? [] : [value];

function missing(field: string): ExpressionOutcome {
  return { value: 'missing', missing: [field] };
}

function result(value: boolean): ExpressionOutcome {
  return { value, missing: [] };
}

/**
 * An unknown amount with a known maximum still decides a comparison when the
 * whole range falls on one side of the threshold (amounts are never negative).
 */
function compareWithBound(
  op: '>' | '>=' | '<' | '<=',
  max: number,
  threshold: number,
): boolean | undefined {
  if (op === '>') return max <= threshold ? false : undefined;
  if (op === '>=') return max < threshold ? false : undefined;
  if (op === '<') return max < threshold ? true : undefined;
  return max <= threshold ? true : undefined;
}

function upperBound(facts: unknown, field: string): number | undefined {
  const bounds = getField(facts, 'upperBounds');
  if (typeof bounds !== 'object' || bounds === null) return undefined;
  const max = (bounds as Record<string, unknown>)[field];
  return typeof max === 'number' ? max : undefined;
}

function evaluateComparison(comparison: Comparison, facts: unknown): ExpressionOutcome {
  const { field, op, value: expected } = comparison;
  const actual = getField(facts, field);

  switch (op) {
    case 'exists':
      return result(!isAbsent(actual));
    case 'notExists':
      return result(isAbsent(actual));
    case '>':
    case '>=':
    case '<':
    case '<=': {
      if (typeof actual !== 'number') {
        const max = upperBound(facts, field);
        const decided =
          max !== undefined && typeof expected === 'number'
            ? compareWithBound(op, max, expected)
            : undefined;
        return decided === undefined
          ? missing(field)
          : { value: decided, missing: [], bounded: [field] };
      }
      if (typeof expected !== 'number') return result(false);
      if (op === '>') return result(actual > expected);
      if (op === '>=') return result(actual >= expected);
      if (op === '<') return result(actual < expected);
      return result(actual <= expected);
    }
    case '==':
      return isAbsent(actual) ? missing(field) : result(actual === expected);
    case 'in':
      return isAbsent(actual) ? missing(field) : result(asList(expected).includes(actual));
    case 'includesAny':
    case 'notIncludesAny': {
      if (!Array.isArray(actual)) return missing(field);
      const includes = asList(expected).some((v) => actual.includes(v));
      return result(op === 'includesAny' ? includes : !includes);
    }
  }
}

/**
 * Evaluates a rule expression against product facts.
 * - all: false if any is false; else missing if any is missing; else true.
 * - any: true if any is true; else missing if any is missing; else false.
 */
export function evaluateExpression(expression: RuleExpression, facts: unknown): ExpressionOutcome {
  if ('all' in expression || 'any' in expression) {
    const isAll = 'all' in expression;
    const parts = (isAll ? expression.all : expression.any).map((e) =>
      evaluateExpression(e, facts),
    );
    const decisive = isAll ? false : true;
    const bounded = [...new Set(parts.flatMap((p) => p.bounded ?? []))];
    const withBounded = (outcome: ExpressionOutcome): ExpressionOutcome =>
      bounded.length > 0 ? { ...outcome, bounded } : outcome;
    if (parts.some((p) => p.value === decisive)) return withBounded(result(decisive));
    const missingParts = parts.filter((p) => p.value === 'missing');
    if (missingParts.length > 0) {
      return withBounded({
        value: 'missing',
        missing: [...new Set(missingParts.flatMap((p) => p.missing))],
      });
    }
    return withBounded(result(!decisive));
  }
  return evaluateComparison(expression, facts);
}
