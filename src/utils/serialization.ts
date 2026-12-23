/**
 * JSON that keeps Date objects (history dates, profile birth date…) when the
 * offline cache is written to and read from AsyncStorage.
 */
const DATE_TAG = '$date';

export function serialize(value: unknown): string {
  return JSON.stringify(value, function replacer(this: Record<string, unknown>, key, current) {
    const raw = this[key];
    return raw instanceof Date ? { [DATE_TAG]: raw.toISOString() } : current;
  });
}

export function deserialize<T = unknown>(text: string): T {
  return JSON.parse(text, (_key, value) => {
    if (
      value &&
      typeof value === 'object' &&
      typeof value[DATE_TAG] === 'string' &&
      Object.keys(value).length === 1
    ) {
      return new Date(value[DATE_TAG]);
    }
    return value;
  }) as T;
}
