// DESIGN-A02: the docs app and Aurora must share one copy of @re-code/flux and one rxjs.
// Resolves every public subpath of the package through the REAL docs Vite config (the alias list,
// dedupe and optimizeDeps) and asserts it lands in `src/`. `--self-test` removes one alias entry and
// one export mapping and expects each to be reported, so the check cannot pass vacuously.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfigFromFile } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const loaded = await loadConfigFromFile(
  { command: 'build', mode: 'production' },
  path.join(root, 'apps/docs/vite.config.ts'),
);
assert.ok(loaded, 'The docs Vite config must load.');

function specifierFor(subpath) {
  return subpath === '.' ? '@re-code/flux' : `@re-code/flux/${subpath.slice(2)}`;
}

/** Resolves a bare specifier the way Vite does: the first alias entry that matches wins. */
function resolveThroughAliases(aliases, specifier) {
  for (const { find, replacement } of aliases) {
    if (typeof find === 'string' ? find === specifier : find.test(specifier)) {
      return typeof find === 'string' ? replacement : specifier.replace(find, replacement);
    }
  }
  return null;
}

/** Returns the list of problems; empty means every export resolves to src/. */
function problems(aliases, exportKeys, config) {
  const found = [];
  for (const subpath of exportKeys) {
    const specifier = specifierFor(subpath);
    const resolved = resolveThroughAliases(aliases, specifier);
    if (!resolved) {
      found.push(`${specifier} has no alias in the docs Vite config, so it would resolve to dist/ (a second Flux).`);
    } else if (!resolved.startsWith(path.join(root, 'src') + path.sep) || !existsSync(resolved)) {
      found.push(`${specifier} resolves to ${resolved}, which is not an existing file under src/.`);
    }
  }
  if (!config.resolve?.dedupe?.includes('rxjs')) found.push('resolve.dedupe must include rxjs.');
  if (!config.optimizeDeps?.exclude?.includes('@re-code/aurora')) {
    found.push(
      'optimizeDeps.exclude must include @re-code/aurora, or its Flux imports are pre-bundled with a second copy.',
    );
  }
  return found;
}

const aliases = loaded.config.resolve?.alias ?? [];
const exportKeys = Object.keys(packageJson.exports);
const real = problems(aliases, exportKeys, loaded.config);
assert.deepEqual(real, [], `One-Flux check failed:\n${real.join('\n')}`);
console.log(
  `✓ single Flux: ${exportKeys.length} @re-code/flux subpaths resolve to src/, rxjs is deduped, Aurora is not pre-bundled`,
);

if (process.argv.includes('--self-test')) {
  const fluxDom = aliases.filter((entry) => !(entry.find instanceof RegExp && entry.find.test('@re-code/flux/dom')));
  assert.ok(
    problems(fluxDom, exportKeys, loaded.config).some((message) => message.includes('@re-code/flux/dom')),
    'Removing the dom alias must be reported.',
  );
  assert.ok(
    problems(aliases, [...exportKeys, './not-aliased'], loaded.config).some((message) =>
      message.includes('not-aliased'),
    ),
    'An export key without an alias must be reported.',
  );
  assert.ok(
    problems(aliases, exportKeys, { resolve: {}, optimizeDeps: {} }).length === 2,
    'A config without dedupe and without the Aurora exclude must be reported.',
  );
  console.log('✓ self-test: a missing alias, an unaliased export key and a missing dedupe are all reported');
}
