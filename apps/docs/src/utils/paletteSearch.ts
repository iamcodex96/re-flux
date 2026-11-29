/** Ranking for the command palette (DESIGN-013). Pure, so it can be tested without a DOM. */

export type PaletteRow = { k: 'page' | 'api'; t: string; d: string; to: string; s?: string; g?: string };

export const MAX_RESULTS = 12;

/** Exact name, then prefix, then a word prefix, then a name match, then signature/description matches. */
export function scoreRow(row: PaletteRow, query: string): number {
  const needle = query.trim().toLowerCase();
  if (!needle) return 0;
  const title = row.t.toLowerCase().replace(/\(\)$/, '');
  if (title === needle) return 100;
  if (title.startsWith(needle)) return 80;
  if (title.split(/[\s&/-]+/).some((word) => word.startsWith(needle))) return 60;
  if (title.includes(needle)) return 50;
  if (row.s?.toLowerCase().includes(needle)) return 25;
  if (row.d.toLowerCase().includes(needle) || row.g?.toLowerCase().includes(needle)) return 20;
  return 0;
}

export function searchRows(rows: readonly PaletteRow[], query: string, limit = MAX_RESULTS): PaletteRow[] {
  if (!query.trim()) return rows.filter((row) => row.k === 'page').slice(0, limit);
  return rows
    .map((row, order) => ({ row, order, score: scoreRow(row, query) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((hit) => hit.row);
}

/** True when `/` or a modifier shortcut should open the palette from this key event. */
export function isPaletteShortcut(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>): boolean {
  if (event.altKey) return false;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') return true;
  if (event.key !== '/' || event.ctrlKey || event.metaKey) return false;
  const target = event.target as HTMLElement | null;
  if (!target || !target.tagName) return true;
  const tag = target.tagName;
  return !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable || tag.startsWith('AU-'));
}
