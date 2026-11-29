// DESIGN-004: no literal hex colour in the docs app's .vue and .ts files. Colours live in
// `styles/abstracts/_tokens.scss` (`--rx-viz-*`); SVG uses `var(--rx-viz-*)` and canvas code uses
// `readCanvasPalette()`. `--self-test` runs the detector on a fixture that has a hex and expects a finding.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docsSrc = path.join(root, 'apps/docs/src');
const HEX = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b/;
// Fragment ids such as `url(#path-stroke)` and `href="#x"` are not colours: a hex must not be a letters-only id.
const FRAGMENT = /(?:url\(|href=["']|id=["'])#/;
/** Files that may keep hex literals, with the reason. Review every addition in the pull request. */
const ALLOWLIST = new Map([]);

function* walk(directory) {
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) {
      if (name === 'locales' || name === 'styles') continue;
      yield* walk(full);
    } else yield full;
  }
}

export function findHexLiterals(source) {
  const hits = [];
  source.split('\n').forEach((line, index) => {
    const withoutFragments = line.replace(/url\(#[A-Za-z0-9_-]+\)/g, '').replace(/href=["']#[^"']*["']/g, '');
    if (HEX.test(withoutFragments) && !FRAGMENT.test(withoutFragments.replace(HEX, ''))) hits.push(index + 1);
  });
  return hits;
}

if (process.argv.includes('--self-test')) {
  assert.deepEqual(findHexLiterals("const color = '#67e8f9';"), [1], 'A hex colour must be found.');
  assert.deepEqual(findHexLiterals('<stop stop-color="#fff" />'), [1], 'A short hex colour must be found.');
  assert.deepEqual(findHexLiterals('fill="url(#path-stroke)"'), [], 'A fragment id is not a colour.');
  assert.deepEqual(findHexLiterals('<a href="#main-content">'), [], 'A hash link is not a colour.');
  console.log('✓ hex literal check self-test: a fixture with a hex fails, fragment ids pass');
} else {
  const failures = [];
  for (const file of walk(docsSrc)) {
    if (!/\.(vue|ts)$/.test(file)) continue;
    const name = path.relative(root, file);
    if (ALLOWLIST.has(name)) continue;
    for (const line of findHexLiterals(readFileSync(file, 'utf8'))) failures.push(`${name}:${line}`);
  }
  assert.deepEqual(
    failures,
    [],
    `Literal hex colours found (use a --rx-viz-* token or readCanvasPalette()):\n${failures.join('\n')}`,
  );
  console.log('✓ hex literals: none in apps/docs/src .vue and .ts files');
}
