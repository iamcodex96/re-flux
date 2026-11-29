/**
 * Canvas and SVG scenes draw with the visualization palette. SVG attributes use the CSS variables directly
 * (`var(--rx-viz-cyan)`); canvas code cannot, so it reads the resolved values here (DESIGN-004). The hex values
 * live only in `styles/abstracts/_tokens.scss`, so `.vue` and `.ts` files carry no colour literals.
 */
export const VIZ_COLORS = {
  cyan: '--rx-viz-cyan',
  violet: '--rx-viz-violet',
  violetSoft: '--rx-viz-violet-soft',
  violetStrong: '--rx-viz-violet-strong',
  indigo: '--rx-viz-indigo',
  sky: '--rx-viz-sky',
  fuchsia: '--rx-viz-fuchsia',
  fuchsiaSoft: '--rx-viz-fuchsia-soft',
  lilac: '--rx-viz-lilac',
  amber: '--rx-viz-amber',
  rose: '--rx-viz-rose',
  yellow: '--rx-viz-yellow',
  ice: '--rx-viz-ice',
  mist: '--rx-viz-mist',
  mistCool: '--rx-viz-mist-cool',
  ink: '--rx-viz-ink',
  teal: '--rx-viz-teal',
} as const;

export type VizColorName = keyof typeof VIZ_COLORS;
export type CanvasPalette = Readonly<Record<VizColorName, string>>;

const cache = new WeakMap<Element, CanvasPalette>();

/**
 * The resolved palette, read once per element (the tokens are static; the site is dark-only). Outside a browser, or
 * when a token is missing, a value is an empty string, which a canvas context ignores and keeps its previous colour.
 */
export function readCanvasPalette(root?: Element): CanvasPalette {
  const element = root ?? (typeof document === 'undefined' ? undefined : document.documentElement);
  const empty = Object.fromEntries(Object.keys(VIZ_COLORS).map((name) => [name, ''])) as Record<VizColorName, string>;
  if (!element) return empty;
  const cached = cache.get(element);
  if (cached) return cached;
  const style = getComputedStyle(element);
  const palette = Object.freeze(
    Object.fromEntries(
      Object.entries(VIZ_COLORS).map(([name, property]) => [name, style.getPropertyValue(property).trim()]),
    ),
  ) as CanvasPalette;
  if (Object.values(palette).every((value) => value !== '')) cache.set(element, palette);
  return palette;
}
