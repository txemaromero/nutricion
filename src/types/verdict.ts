import { z } from 'zod';

/** Suitability verdicts, from best to worst severity (see domain/suitability/severity). */
export const VERDICTS = ['APTO', 'SIN_DATOS', 'PRECAUCION', 'NO_RECOMENDADO'] as const;

export const verdictSchema = z.enum(VERDICTS);
export type Verdict = z.infer<typeof verdictSchema>;

/** Verdicts a rule can produce when it triggers. */
export const ruleVerdictSchema = z.enum(['PRECAUCION', 'NO_RECOMENDADO']);
export type RuleVerdict = z.infer<typeof ruleVerdictSchema>;
