// DESIGN-A03 contract for the Aurora glue in apps/docs/src/aurora and the docs sources.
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

const files = [...walk(docsSrc)].filter((file) => /\.(vue|ts)$/.test(file));
const gluePath = path.join(docsSrc, 'aurora');

for (const file of walk(gluePath)) {
  assert.ok(
    !/defineComponent\(/.test(readFileSync(file, 'utf8')),
    `${path.relative(root, file)}: Aurora glue is functions and directives only, no wrapper components.`,
  );
}

for (const file of files) {
  const source = readFileSync(file, 'utf8');
  const relative = path.relative(root, file);
  assert.ok(
    !/aurora\/loader/.test(source),
    `${relative}: import per-component subpaths, never @re-code/aurora/loader.`,
  );
  assert.ok(!/aurora\/utilities\.css/.test(source), `${relative}: do not import @re-code/aurora/utilities.css.`);
  assert.ok(
    !/<au-[a-z-]+[^>]*[ :]class=/.test(source),
    `${relative}: never bind class on an au-* host; style through a wrapper, ::part or custom properties.`,
  );
}

const shell = readFileSync(path.join(gluePath, 'register-shell.ts'), 'utf8');
assert.ok(
  !/^\s*import\s[^(]*from\s+['"]@re-code\/aurora/m.test(shell),
  'register-shell.ts must use dynamic import() only.',
);
assert.ok(/import\('@re-code\/aurora\//.test(shell), 'register-shell.ts must import Aurora entry points dynamically.');

const main = readFileSync(path.join(docsSrc, 'main.ts'), 'utf8');
assert.ok(
  main.indexOf('.mount(') !== -1 && main.indexOf('registerShell()') > main.indexOf('.mount('),
  'main.ts must call registerShell() after app.mount().',
);

const docsPackage = JSON.parse(readFileSync(path.join(root, 'apps/docs/package.json'), 'utf8'));
assert.match(
  docsPackage.dependencies['@re-code/aurora'],
  /^\d+\.\d+\.\d+(-[\w.]+)?$/,
  '@re-code/aurora must be an exact version.',
);
for (const [name, spec] of Object.entries({ ...docsPackage.dependencies, ...docsPackage.devDependencies })) {
  assert.ok(!/^(file|link|git\+|github):/.test(spec), `${name}: no file:, link:, git or github specifiers.`);
}

console.log('✓ Aurora glue: no wrappers, no loader import, no class on hosts, dynamic shell after mount, exact pin');
