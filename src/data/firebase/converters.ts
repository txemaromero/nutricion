import type { DocumentSnapshot } from 'firebase/firestore';
import type { z } from 'zod';

type WithToDate = { toDate: () => Date };

function isTimestamp(value: unknown): value is WithToDate {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Partial<WithToDate>).toDate === 'function'
  );
}

/** Converts Firestore Timestamps (at any depth) into JS Dates. */
export function timestampsToDates(value: unknown): unknown {
  if (value instanceof Date) return value;
  if (isTimestamp(value)) return value.toDate();
  if (Array.isArray(value)) return value.map(timestampsToDates);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, v === null ? undefined : timestampsToDates(v)]),
    );
  }
  return value;
}

export class InvalidDocumentError extends Error {
  constructor(
    readonly path: string,
    readonly issues: string,
  ) {
    super(`Invalid document at ${path}: ${issues}`);
    this.name = 'InvalidDocumentError';
  }
}

/**
 * Reads and validates a document with its zod schema. Pending server
 * timestamps are estimated so freshly written documents validate.
 * Null values are treated as absent (optional) except where the schema
 * explicitly allows null.
 */
export function parseDoc<T extends z.ZodTypeAny>(
  snapshot: DocumentSnapshot,
  schema: T,
  { keepNulls = [] as string[] } = {},
): z.infer<T> | null {
  if (!snapshot.exists()) return null;
  const raw = snapshot.data({ serverTimestamps: 'estimate' });
  const nulls = Object.fromEntries(keepNulls.filter((k) => raw[k] === null).map((k) => [k, null]));
  const data = { ...(timestampsToDates(raw) as Record<string, unknown>), ...nulls };
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new InvalidDocumentError(snapshot.ref.path, result.error.message);
  }
  return result.data;
}
