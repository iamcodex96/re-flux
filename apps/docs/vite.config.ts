import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { createGithubPagesRouteFallbackHtml } from '../../scripts/lib/github-pages-route-fallback.mjs';
import { fluxSourceAliases } from '../../scripts/lib/flux-source-aliases.mjs';
import vue from '@vitejs/plugin-vue';
import { NodePackageImporter } from 'sass';

const libraryPackage = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  version: string;
  exports: Record<string, string | { import?: string; default?: string }>;
};
const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 're-flux';
const base = process.env.VITE_BASE_PATH ?? (process.env.GITHUB_ACTIONS ? `/${repositoryName}/` : '/');

const githubPagesRouteFallback: Plugin = {
  name: 'github-pages-hash-route-fallback',
  apply: 'build' as const,
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: '404.html',
      source: createGithubPagesRouteFallbackHtml(base),
    });
  },
};

export default defineConfig({
  base,
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('au-') } } }),
    githubPagesRouteFallback,
  ],
  // `pkg:@re-code/aurora/scss/...` lets the docs generate Aurora's utilities selectively (DESIGN-A06).
  css: { preprocessorOptions: { scss: { importers: [new NodePackageImporter()] } } },
  optimizeDeps: { exclude: ['@re-code/aurora'] },
  define: {
    __RE_FLUX_VERSION__: JSON.stringify(libraryPackage.version),
  },
  resolve: {
    // One Flux: dependencies of the docs (Aurora) must see the same modules as the docs sources.
    dedupe: ['rxjs'],
    alias: [
      ...fluxSourceAliases(libraryPackage.exports).map(({ find, replacement }) => ({ find, replacement })),
      { find: '@lib/dom', replacement: fileURLToPath(new URL('../../src/adapters/dom.ts', import.meta.url)) },
      { find: '@lib/svg', replacement: fileURLToPath(new URL('../../src/adapters/svg.ts', import.meta.url)) },
      { find: '@lib/canvas', replacement: fileURLToPath(new URL('../../src/adapters/canvas.ts', import.meta.url)) },
      { find: '@lib/three', replacement: fileURLToPath(new URL('../../src/adapters/three.ts', import.meta.url)) },
      { find: '@lib/steering', replacement: fileURLToPath(new URL('../../src/steering.ts', import.meta.url)) },
      { find: '@lib/flow-field', replacement: fileURLToPath(new URL('../../src/flowField.ts', import.meta.url)) },
      { find: '@lib/utils', replacement: fileURLToPath(new URL('../../src/utils.ts', import.meta.url)) },
      { find: '@lib/effects/canvas', replacement: fileURLToPath(new URL('../../src/effects/canvas.ts', import.meta.url)) },
      { find: '@demos/canvas', replacement: fileURLToPath(new URL('./src/demos/canvas/index.ts', import.meta.url)) },
      { find: '@lib', replacement: fileURLToPath(new URL('../../src/index.ts', import.meta.url)) },
    ],
  },
});
