import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { resolveLocaleReferences as resolveForScripts } from '../../scripts/lib/locale.mjs';
import { resolveLocaleReferences } from '../../apps/docs/src/utils/localeReferences';

const en = JSON.parse(readFileSync(path.join(process.cwd(), 'apps/docs/src/locales/en.json'), 'utf8')) as unknown;

describe('Given the docs locale references', () => {
  it('resolves the real locale exactly like the scripts resolver and leaves no reference behind', () => {
    const resolved = resolveLocaleReferences(en);
    expect(resolved).toEqual(resolveForScripts(en));
    expect(JSON.stringify(resolved)).not.toContain('@ref:');
  });

  it('resolves chained references and arrays', () => {
    const locale = { a: { b: 'x', c: '@ref:a.b', d: ['@ref:a.c', 'plain'] } };
    expect(resolveLocaleReferences(locale)).toEqual({ a: { b: 'x', c: 'x', d: ['x', 'plain'] } });
  });

  it('throws the same message for an unknown reference', () => {
    expect(() => resolveLocaleReferences({ a: '@ref:missing.path' })).toThrow(
      'Unknown locale reference: @ref:missing.path',
    );
    expect(() => resolveLocaleReferences({ a: { b: 1 }, c: '@ref:a.b.c' })).toThrow(
      'Unknown locale reference: @ref:a.b.c',
    );
  });

  it('throws the same message for a circular reference', () => {
    expect(() => resolveLocaleReferences({ a: '@ref:b', b: '@ref:a' })).toThrow(
      'Circular locale reference: b -> a -> b',
    );
  });

  it('throws when a reference does not resolve to text', () => {
    expect(() => resolveLocaleReferences({ a: { b: 1 }, c: '@ref:a.b' })).toThrow(
      'Locale reference must resolve to text: @ref:a.b',
    );
    expect(() => resolveLocaleReferences({ a: { b: 1 }, c: '@ref:a' })).toThrow(
      'Locale reference must resolve to text: @ref:a',
    );
  });
});
