// DESIGN-003: motion has one source in the docs app. No raw requestAnimationFrame call, and only the motion
// modules read prefers-reduced-motion. Run as part of `npm run check:docs`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docsSrc = path.join(root, 'apps/docs/src');

function* walk(directory) {
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
const rel = (file) => path.relative(root, file);

// requestAnimationFrame( is allowed only where the benchmark measures the real display cadence on purpose.
const RAF_EXCEPTIONS = new Set(['apps/docs/src/benchmarks/environment.ts']);
// prefers-reduced-motion is read only here (App.vue keeps the skip link's scroll behaviour).
const MEDIA_ALLOWED = new Set([
  'apps/docs/src/motion/siteMotion.ts',
  'apps/docs/src/motion/pageMotion.ts',
  'apps/docs/src/App.vue',
]);

for (const file of walk(docsSrc)) {
  if (!/\.(vue|ts)$/.test(file)) continue;
  const code = stripComments(readFileSync(file, 'utf8'));
  const name = rel(file);
  if (!RAF_EXCEPTIONS.has(name)) {
    assert.ok(
      !/requestAnimationFrame\s*\(/.test(code),
      `${name}: use nextFrame() or frameCoordinator, not raw requestAnimationFrame.`,
    );
  }
  if (!MEDIA_ALLOWED.has(name)) {
    assert.ok(
      !/matchMedia\(\s*['"`][^'"`]*prefers-reduced-motion/.test(code),
      `${name}: read motion preferences from getSiteMotion() or useMotionGate(), not matchMedia.`,
    );
  }
}

// The entry must not pull rxjs in through the switch: the entry-level motion files import nothing.
const pageMotion = readFileSync(path.join(docsSrc, 'motion/pageMotion.ts'), 'utf8');
assert.ok(!/^import\s/m.test(pageMotion), 'motion/pageMotion.ts is in the entry bundle and must import nothing.');
const app = readFileSync(path.join(docsSrc, 'App.vue'), 'utf8');
assert.ok(
  !/motion\/siteMotion|motion\/useMotionGate/.test(app),
  'App.vue must not import the lazy site motion source.',
);

console.log(
  '✓ site motion: no raw requestAnimationFrame, one reader of prefers-reduced-motion, entry stays free of rxjs',
);
