// DESIGN-A03: the `au-*` tags in Vue templates are typed from Aurora's own `./vue` declarations.
// Without flags, vue-tsc must pass on apps/docs/type-tests. With --self-test, a wrong `variant` is
// swapped in and vue-tsc must FAIL, which proves the types are really being checked.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const testFile = `${root}apps/docs/type-tests/aurora.vue`;
const original = readFileSync(testFile, 'utf8');

function typecheck() {
  return spawnSync('npx', ['vue-tsc', '--noEmit', '-p', 'apps/docs/type-tests/tsconfig.json'], {
    cwd: root,
    encoding: 'utf8',
  });
}

const clean = typecheck();
assert.equal(clean.status, 0, `vue-tsc must pass on the type test.\n${clean.stdout}${clean.stderr}`);
console.log('✓ au-* tags and vAuModel type-check in apps/docs/type-tests/aurora.vue');

if (process.argv.includes('--self-test')) {
  try {
    writeFileSync(testFile, original.replace('variant="primary"', 'variant="not-a-variant"'));
    const broken = typecheck();
    assert.notEqual(broken.status, 0, 'vue-tsc must fail when an au-button gets an invalid variant.');
    assert.match(broken.stdout + broken.stderr, /not-a-variant/, 'The failure must name the invalid variant.');
    console.log('✓ self-test: an invalid au-button variant fails vue-tsc');
  } finally {
    writeFileSync(testFile, original);
  }
}
