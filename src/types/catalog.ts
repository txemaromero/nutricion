import { z } from 'zod';

import { ruleVerdictSchema } from './verdict';

/** Catalog collections: conditions, rules and recommendations (read-only for the client). */

export const conditionTypeSchema = z.enum(['disease', 'allergy', 'intolerance', 'general']);
export type ConditionType = z.infer<typeof conditionTypeSchema>;

export const conditionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** `general` applies to every user and is not shown in the selection list. */
  type: conditionTypeSchema,
  description: z.string(),
  order: z.number().int(),
  active: z.boolean(),
});
export type Condition = z.infer<typeof conditionSchema>;

export const COMPARISON_OPS = [
  '>',
  '>=',
  '<',
  '<=',
  '==',
  'in',
  'includesAny',
  'notIncludesAny',
  'exists',
  'notExists',
] as const;
export const comparisonOpSchema = z.enum(COMPARISON_OPS);
export type ComparisonOp = z.infer<typeof comparisonOpSchema>;

const scalarSchema = z.union([z.number(), z.string(), z.boolean()]);

export const comparisonSchema = z.object({
  field: z.string().min(1),
  op: comparisonOpSchema,
  value: z.union([scalarSchema, z.array(scalarSchema)]).optional(),
});
export type Comparison = z.infer<typeof comparisonSchema>;

export type RuleExpression = Comparison | { all: RuleExpression[] } | { any: RuleExpression[] };

export const ruleExpressionSchema: z.ZodType<RuleExpression> = z.lazy(() =>
  z.union([
    comparisonSchema,
    z.object({ all: z.array(ruleExpressionSchema).min(1) }),
    z.object({ any: z.array(ruleExpressionSchema).min(1) }),
  ]),
);

export const ruleSchema = z.object({
  id: z.string().min(1),
  conditionId: z.string().min(1),
  verdict: ruleVerdictSchema,
  when: ruleExpressionSchema,
  /** Exception: when it holds, the rule does not trigger (e.g. a gluten-free label). */
  unless: ruleExpressionSchema.optional(),
  reason: z.string().min(1),
  recommendationId: z.string().min(1).optional(),
  active: z.boolean().default(true),
  version: z.number().int().positive().default(1),
});
export type Rule = z.infer<typeof ruleSchema>;

export const recommendationSchema = z.object({
  id: z.string().min(1),
  conditionId: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(1),
  order: z.number().int(),
});
export type Recommendation = z.infer<typeof recommendationSchema>;
