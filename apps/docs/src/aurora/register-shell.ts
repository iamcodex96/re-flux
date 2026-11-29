/**
 * Loads the Aurora components that every page of the docs shell needs.
 *
 * `main.ts` calls this **after** `app.mount()`. Aurora's per-component entry points auto-define their
 * custom element when the module is evaluated, so a static import would upgrade the elements before
 * Vue has mounted. Dynamic `import()` keeps the shell in its own chunk, out of the entry bundle.
 *
 * Only per-component subpaths are imported: never Aurora's lazy loader entry, which bypasses Vite's
 * chunk graph and the size budgets. Routes and organisms import the other components themselves.
 */
export function registerShell(): Promise<void> {
  return Promise.all([
    import('@re-code/aurora/actions/au-button'),
    import('@re-code/aurora/primitives/au-icon'),
    import('./register-icons').then(({ registerDocsIcons }) => registerDocsIcons()),
  ]).then(() => undefined);
}
