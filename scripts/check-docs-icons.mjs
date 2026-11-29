// DESIGN-A05: the docs use Aurora's `au-icon` with Lucide slugs, and every slug a source file names must
// be registered in apps/docs/src/aurora/register-icons.ts (an unregistered icon renders empty).
// Also guards the removal of the MDI font and the Material Symbols stylesheet.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docsSrc = path.join(root, 'apps/docs/src');
const lucide = await import('@lucide/icons');

const kebab = (name) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])([0-9])/g, '$1$2')
    .toLowerCase();
const lucideSlugs = new Set(
  Object.keys(lucide)
    .filter((key) => /^[A-Z]/.test(key))
    .map(kebab),
);

function* walk(directory) {
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

// 1. The MDI font and Material Symbols are gone.
const docsPackage = JSON.parse(readFileSync(path.join(root, 'apps/docs/package.json'), 'utf8'));
assert.ok(!docsPackage.dependencies?.['@mdi/font'], '@mdi/font must not be a docs dependency.');
const indexHtml = readFileSync(path.join(root, 'apps/docs/index.html'), 'utf8');
assert.ok(
  !/Material\+Symbols|materialdesignicons/i.test(indexHtml),
  'index.html must not load Material Symbols or MDI.',
);

const files = [...walk(docsSrc)].filter((file) => /\.(vue|ts|scss|json)$/.test(file));
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  const relative = path.relative(root, file);
  assert.ok(!/\bmdi-[a-z]/.test(source), `${relative}: an mdi- icon name remains.`);
  assert.ok(
    !/@mdi\/font|material-symbols|materialdesignicons/i.test(source),
    `${relative}: MDI or Material Symbols remains.`,
  );
}

// 2. Every slug named next to an icon property is registered.
const registerSource = readFileSync(path.join(docsSrc, 'aurora/register-icons.ts'), 'utf8');
const registered = new Set([...registerSource.matchAll(/^\s+([A-Z][A-Za-z0-9]*),$/gm)].map((match) => kebab(match[1])));
registered.add('custom:github');

const used = new Map();
const slugPattern = /['"]([a-z0-9]+(?:-[a-z0-9]+)*|custom:[a-z0-9-]+)['"]/g;
// An icon is named in the value of an icon-like key (`icon="x"`, `:icon="a ? 'x' : 'y'"`, `icon: 'x'`,
// `prepend-icon`) or in the text slot of <UiIcon>.
const iconValue = /(?:^|[\s:"'])(?:icon|[A-Za-z-]*-icon|[a-z]+Icon)["']?\s*[=:]\s*("[^"]*"|'[^']*')/g;
const iconSlot = /<UiIcon[^>]*>([^<]*)<\/UiIcon>/g;
function note(text, file) {
  for (const match of text.matchAll(slugPattern)) {
    const slug = match[1];
    if (lucideSlugs.has(slug) || slug.startsWith('custom:')) used.set(slug, path.relative(root, file));
  }
}
for (const file of files) {
  if (file.endsWith('register-icons.ts')) continue;
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(iconValue)) {
    const inner = match[1].slice(1, -1);
    note(`'${inner}'`, file); // the value is the slug itself
    note(inner, file); // the value is an expression with quoted slugs
  }
  for (const match of source.matchAll(iconSlot)) note(match[1], file);
}
const unregistered = [...used].filter(([slug]) => !registered.has(slug));
assert.deepEqual(
  unregistered,
  [],
  `Icons used but not registered in register-icons.ts: ${unregistered.map(([slug, file]) => `${slug} (${file})`).join(', ')}`,
);
console.log(
  `✓ docs icons: ${used.size} slugs used, all registered (${registered.size}); no MDI font or Material Symbols`,
);
