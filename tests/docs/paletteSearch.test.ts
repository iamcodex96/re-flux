import { describe, expect, it } from '@jest/globals';
import { isPaletteShortcut, searchRows, type PaletteRow } from '../../apps/docs/src/utils/paletteSearch';

const rows: PaletteRow[] = [
  { k: 'api', t: 'Animation', d: 'Owns a playhead', s: 'new Animation()', to: '/docs/api-reference' },
  { k: 'api', t: 'RetargetableMotion', d: 'Spring that retargets mid-flight', to: '/docs/api-reference' },
  { k: 'api', t: 'retargetMotion()', d: 'Helper', to: '/docs/api-reference' },
  { k: 'page', t: 'Timelines', d: 'CORE CONCEPTS', to: '/docs/timelines' },
];

describe('palette search', () => {
  it('ranks name prefixes above description matches', () => {
    expect(searchRows(rows, 'retarget').map((row) => row.t)).toEqual(['RetargetableMotion', 'retargetMotion()']);
  });
  it('prefers an exact name', () => {
    expect(searchRows(rows, 'animation')[0]?.t).toBe('Animation');
  });
  it('lists pages when the query is empty', () => {
    expect(searchRows(rows, '').map((row) => row.k)).toEqual(['page']);
  });
  it('opens on Ctrl/Meta+K anywhere and on / outside inputs only', () => {
    const div = { tagName: 'DIV', isContentEditable: false } as unknown as EventTarget;
    const input = { tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget;
    const base = { ctrlKey: false, metaKey: false, altKey: false };
    expect(isPaletteShortcut({ ...base, key: 'k', ctrlKey: true, target: input })).toBe(true);
    expect(isPaletteShortcut({ ...base, key: 'K', metaKey: true, target: div })).toBe(true);
    expect(isPaletteShortcut({ ...base, key: '/', target: div })).toBe(true);
    expect(isPaletteShortcut({ ...base, key: '/', target: input })).toBe(false);
  });
});
