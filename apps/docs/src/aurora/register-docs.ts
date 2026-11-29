/**
 * Loads the Aurora components that only the Docs route uses (DESIGN-A06). The shell parts (`au-button`, `au-icon`)
 * come from `register-shell.ts`. Per-component subpaths only, and after mount, so the elements upgrade once Vue has
 * rendered them and the parts stay out of the entry chunk.
 */
export function registerDocsRoute(): Promise<void> {
  return Promise.all([
    import('@re-code/aurora/data-display/au-badge'),
    import('@re-code/aurora/data-display/au-card'),
    import('@re-code/aurora/feedback/au-alert'),
  ]).then(() => undefined);
}
