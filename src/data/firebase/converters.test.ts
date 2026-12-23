import type { DocumentSnapshot } from 'firebase/firestore';
import { z } from 'zod';

import { InvalidDocumentError, parseDoc, timestampsToDates } from './converters';

const ts = (iso: string) => ({ toDate: () => new Date(iso) });

function snapshot(data: Record<string, unknown> | undefined): DocumentSnapshot {
  return {
    exists: () => data !== undefined,
    data: () => data,
    ref: { path: 'users/u1' },
  } as unknown as DocumentSnapshot;
}

describe('timestampsToDates', () => {
  it('converts nested timestamps and keeps dates and primitives', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(
      timestampsToDates({
        a: ts('2026-12-15T10:00:00Z'),
        b: [ts('2026-12-14T10:00:00Z'), 3],
        c: { d: ts('2026-12-13T10:00:00Z'), e: 'x', f: null },
        g: date,
      }),
    ).toEqual({
      a: new Date('2026-12-15T10:00:00Z'),
      b: [new Date('2026-12-14T10:00:00Z'), 3],
      c: { d: new Date('2026-12-13T10:00:00Z'), e: 'x', f: undefined },
      g: date,
    });
  });
});

describe('parseDoc', () => {
  const schema = z.object({
    name: z.string(),
    at: z.date(),
    grade: z.string().nullable(),
    brand: z.string().optional(),
  });

  it('returns null for a missing document', () => {
    expect(parseDoc(snapshot(undefined), schema)).toBeNull();
  });

  it('validates and converts data, keeping only the requested nulls', () => {
    const doc = snapshot({ name: 'x', at: ts('2026-12-15T10:00:00Z'), grade: null, brand: null });
    expect(parseDoc(doc, schema, { keepNulls: ['grade'] })).toEqual({
      name: 'x',
      at: new Date('2026-12-15T10:00:00Z'),
      grade: null,
      brand: undefined,
    });
  });

  it('throws InvalidDocumentError with the document path', () => {
    expect(() => parseDoc(snapshot({ name: 1 }), schema)).toThrow(InvalidDocumentError);
    expect(() => parseDoc(snapshot({ name: 1 }), schema)).toThrow(/users\/u1/);
  });
});
