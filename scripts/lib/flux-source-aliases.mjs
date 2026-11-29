import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

/**
 * Maps every public subpath of `@re-code/flux` to its TypeScript source (DESIGN-A02).
 *
 * Aurora imports `@re-code/flux/dom` and `@re-code/flux/core` at runtime. Left alone, Node's package
 * self-reference would resolve them to the built `dist/` files while the docs import `src/`, which means
 * two copies of Flux and two frame coordinators (two animation clocks). Pointing every subpath at `src/`
 * gives the docs app and Aurora the same module instances.
 *
 * The map is derived from `exports` in `package.json`, so it cannot drift when a subpath is added.
 */
export function fluxSourceAliases(exportsMap) {
  return Object.entries(exportsMap).map(([subpath, target]) => {
    const distFile = typeof target === 'string' ? target : (target.import ?? target.default);
    const sourceFile = distFile.replace(/^\.\/dist\//, 'src/').replace(/\.js$/, '.ts');
    const specifier = subpath === '.' ? '@re-code/flux' : `@re-code/flux/${subpath.slice(2)}`;
    const escaped = specifier.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    return { find: new RegExp(`^${escaped}$`), replacement: path.join(root, sourceFile), specifier, sourceFile };
  });
}
