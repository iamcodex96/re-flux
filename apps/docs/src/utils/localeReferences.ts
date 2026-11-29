import { get } from '@re-code/basics/object/get';

export const LOCALE_REFERENCE_PREFIX = '@ref:';

type LocaleRecord = Record<string, unknown>;

/** Resolve @ref:app.view.common.* aliases once so copy is authored only once in locale JSON. */
export function resolveLocaleReferences<T>(locale: T): T {
  const root = locale as unknown as LocaleRecord;

  const MISSING = Symbol('missing locale reference');

  const lookup = (path: string): unknown => {
    const value = get(root, path, MISSING);
    if (value === MISSING) throw new Error(`Unknown locale reference: ${LOCALE_REFERENCE_PREFIX}${path}`);
    return value;
  };

  function resolve(value: unknown, activeReferences: string[] = []): unknown {
    if (typeof value === 'string' && value.startsWith(LOCALE_REFERENCE_PREFIX)) {
      const path = value.slice(LOCALE_REFERENCE_PREFIX.length);
      if (activeReferences.includes(path)) {
        throw new Error(`Circular locale reference: ${[...activeReferences, path].join(' -> ')}`);
      }
      const target = lookup(path);
      if (typeof target !== 'string') {
        throw new Error(`Locale reference must resolve to text: ${LOCALE_REFERENCE_PREFIX}${path}`);
      }
      return resolve(target, [...activeReferences, path]);
    }
    if (Array.isArray(value)) return value.map((item) => resolve(item, activeReferences));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolve(item, activeReferences)]));
    }
    return value;
  }

  return resolve(locale) as T;
}

