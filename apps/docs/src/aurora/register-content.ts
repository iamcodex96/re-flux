/**
 * Loads the Aurora components the content routes use (DESIGN-A06): card, badge, alert and the form controls. The shell
 * parts (`au-button`, `au-icon`) come from `register-shell.ts`. Per-component subpaths only, and after mount, so the
 * elements upgrade once Vue has rendered them and the parts stay out of the entry chunk. Safe to call from several
 * routes: the modules are evaluated once.
 */
export function registerContentParts(): Promise<void> {
  return Promise.all([
    import('@re-code/aurora/data-display/au-badge'),
    import('@re-code/aurora/data-display/au-card'),
    import('@re-code/aurora/feedback/au-alert'),
    import('@re-code/aurora/forms/au-input'),
    import('@re-code/aurora/forms/au-select'),
    import('@re-code/aurora/forms/au-switch'),
  ]).then(() => undefined);
}
