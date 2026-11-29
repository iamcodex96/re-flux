// DESIGN-013: build-time search index for the command palette.
// Generated from the same locale source as the API reference and the page navigation, never by hand.
// `node scripts/build-search-index.mjs` writes it; `--check` fails when the committed file is stale.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

import { resolveLocaleReferences } from './lib/locale.mjs';

const root = new URL('../', import.meta.url);
const localeUrl = new URL('apps/docs/src/locales/en.json', root);
const outUrl = new URL('apps/docs/src/generated/search-index.json', root);

const PLAYGROUND_ROUTES = {
  animation: '/playground/animation',
  timeline: '/playground/timeline',
  easings: '/playground/easings',
  tween: '/playground/tween',
  spring: '/playground/spring',
  frames: '/playground/frames',
  gestures: '/playground/gestures',
  streams: '/playground/streams',
  adaptive: '/playground/adaptive',
  canvas: '/playground/canvas',
  steering: '/playground/steering',
  api: '/playground/api',
};
const VISUAL_ROUTES = [
  ['svgAndGeometry', 'pathsMorphingAndFilters', '/visuals/svg'],
  ['webglAndShaders', 'fragmentShaderStudies', '/visuals/shaders'],
  ['canvasAndData', 'particlesWavesAndSpectra', '/visuals/canvas'],
  ['domAndInteractions', 'countersDragAndLayout', '/visuals/interactions'],
  ['scrollMotion', 'triggersAndTimelineScrubbing', '/visuals/scroll'],
];

/** Compact rows: [kind, title, detail, target, group]. Short keys keep the lazy chunk small. */
export function buildSearchIndex(locale) {
  const view = locale.app.view;
  const rows = [];

  for (const section of view.docs.pageNavigation) {
    for (const link of section.links) {
      rows.push({ k: 'page', t: link.label, d: section.label, to: link.to });
    }
  }
  for (const [key, page] of Object.entries(view.playgroundLayout.pages)) {
    const to = PLAYGROUND_ROUTES[key];
    assert.ok(to, `Playground page "${key}" has no route in the search index.`);
    rows.push({ k: 'page', t: page.title, d: page.description, to });
  }
  const visual = view.visualShowcase.staticText;
  for (const [title, subtitle, to] of VISUAL_ROUTES) {
    assert.ok(visual[title] && visual[subtitle], `Visual Lab copy "${title}" is missing.`);
    rows.push({ k: 'page', t: visual[title], d: visual[subtitle], to });
  }
  rows.push({ k: 'page', t: view.navigation.benchmarkLab, d: '', to: '/benchmarks' });

  const api = view.docs.apiReference;
  for (const entry of api.entries) {
    rows.push({
      k: 'api',
      t: entry.name,
      d: entry.description,
      s: entry.signature,
      g: entry.category,
      to: '/docs/api-reference',
    });
  }
  return rows;
}

export async function renderSearchIndex() {
  const locale = resolveLocaleReferences(JSON.parse(await readFile(localeUrl, 'utf8')));
  return `${JSON.stringify(buildSearchIndex(locale))}\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const next = await renderSearchIndex();
  if (process.argv.includes('--check')) {
    const current = await readFile(outUrl, 'utf8').catch(() => '');
    assert.equal(
      current,
      next,
      'apps/docs/src/generated/search-index.json is stale: run node scripts/build-search-index.mjs',
    );
    process.stdout.write('✓ Search index is fresh\n');
  } else {
    await writeFile(outUrl, next);
    process.stdout.write(`✓ Search index written (${(next.length / 1024).toFixed(1)} KB)\n`);
  }
}
