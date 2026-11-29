# Documentation design system

The docs frontend uses Vue 3, TypeScript, SCSS, CSS custom properties, and Aurora web components (`au-*`) for interactive parts. Structure that Aurora does not cover (grid, card parts, divider, accordion, progress, list, range) is native HTML styled by `styles/components/_native.scss`; the old `Ui*` primitives were retired in DESIGN-A06.

## Layout principles

- Use full-bleed layouts for visual scenes, hero sections, interactive canvases, and immersive storytelling.
- Use content rails for reading-heavy content. Choose a readable width instead of stretching articles and code samples across the whole viewport.
- Use wide rails for dashboards and playgrounds, where extra horizontal space helps the live preview and controls coexist.
- Prefer responsive CSS Grid and Flexbox primitives to nested framework grids. All flex/grid children that contain dynamic content should have `min-width: 0`.
- Start from mobile constraints. Avoid horizontal page overflow at 320 CSS pixels, respect safe viewport units, and only introduce sticky or horizontal-scroll experiences when they remain navigable on touch devices.

## Styling ownership

All shared/global Sass lives under `apps/docs/src/styles/` and is assembled through `main.scss`:

- `abstracts/_tokens.scss` is the single source of truth for theme-aware colors, the brand/visual accent palette, typography, spacing, radii, breakpoints, z-index layers, shadows, motion durations, and content widths. Use these tokens for repeated design decisions instead of literal values.
- `base/` owns the reset, typography primitives, and accessibility behavior.
- `layout/_primitives.scss` owns reusable content rails, full-bleed sections, stacks, and responsive grids.
- `components/` owns shared UI primitives, code presentations, docs demos, and reusable playground components.
- `views/` owns page-level styling. Long pages are split into purpose-named subfolders: `docs/` separates the application/sidebar shell, article layout, navigation, article content and responsive rules; `home/` separates the hero, story, Visual Lab gallery, principles, closing section and responsive behavior; `visual-lab/` separates layout, scenes, navigation, scroll scenes and responsive rules; `playgrounds/` separates stages by animation primitive and a shared responsive layer. The underscored files at `views/_*.scss` are small entrypoints that assemble these modules in cascade order.
- `components/docs-demos/` groups reusable documentation scenes by visualization type. `components/docs-visual-example/` groups the scoped `DocsVisualExample` rules by demo family, imported through `components/docs-visual-example.scss`.
- Non-shared styles for individual Vue components live in named SCSS files under `components/` or `views/` and are attached through `<style scoped lang="scss" src="...">`. Keep these scoped styles scoped; do not import them globally. When a scoped stylesheet grows, split it into partials and `@use` them from its scoped entrypoint.

Use Sass nesting for BEM element/modifier selectors (`&__element`, `&--modifier`), shared component states, true descendants, pseudo-states and media queries belonging to a component. Keep unrelated selectors at the top level even if they happen to be near each other in the markup; nesting should express real ownership, not just reduce line count. `main.scss` is the only global stylesheet entrypoint; add new global rules to the appropriate partial and import the entrypoint once.

## Theme

The app uses a single dark theme to keep the brand palette and visual examples consistent. The document root declares `data-rx-theme="dark"` and `color-scheme: dark`; there is no theme toggle or light palette. Theme channel tokens use `--rx-theme-*` RGB triples where alpha compositing is useful; semantic colors use `--rx-color-*`. Fixed brand colors use `--rx-brand-*`, and specialized colors for illustrations and Visual Lab scenes live in the same token file. Use Sass breakpoint variables for media queries (CSS custom properties are not valid media-query values). Prefer `--rx-space-*`, `--rx-radius-*`, `--rx-font-*`, `--rx-motion-*`, `--rx-shadow-*` and `--rx-z-*` for shared styling. Component-specific geometry (SVG paths, particle coordinates, animation-cycle durations) may remain local when it is not a reusable design decision.

## Accessibility and motion

- Keep semantic headings, landmarks, labels, and accessible names on controls.
- Preserve visible keyboard focus and keyboard-operable navigation.
- Respect `prefers-reduced-motion` for CSS transitions and scrolling. JavaScript-driven demos should have explicit playback controls when continuous movement is not essential.
- Check keyboard navigation, 200% zoom, and a 320px viewport during every layout migration.
- Do not trap the user's native scroll position or require horizontal scrolling to access ordinary documentation content.

## Visualizations

- Keep easing curves and timeline graphs in native SVG/CSS unless a specialized chart library has a demonstrated benefit.
- Let the owning Vue view handle playback, tab visibility, resize observation, input, and resource cleanup. Home demos should share their focused rendering components and pause when off-screen.
- Prefer public re;Flux primitives for scheduling and interpolation rather than creating unrelated animation loops for every demo.
- Restore modified styles, SVG attributes, DOM nodes, observers, and listeners when a scene is disposed.

## Design-token quality gate

Run `npm run check:scss-tokens` after styling changes. The check prevents raw hex/RGB palette values, numeric z-index layers, undefined Sass breakpoints, hardcoded width media-query breakpoints, and repeated literal typography/spacing/radius values from spreading through component/view SCSS. Put shared choices in `abstracts/_tokens.scss` or responsive thresholds in `abstracts/_breakpoints.scss`. It intentionally allows one-off geometry such as SVG/canvas dimensions, path coordinates, animation cycles, and bespoke responsive `clamp()` values when they describe a single illustration rather than a reusable design decision.

## Aurora dependency and upgrade policy

- `@re-code/aurora` is a dependency of the docs app only (`apps/docs/package.json`), pinned to an **exact** version (currently `0.3.0`, no `^` or `~`). The library `@re-code/flux` never depends on Aurora.
- The version comes from the npm registry. Never use `file:`, `link:`, `github:` or git specifiers in `apps/docs/package.json` or `package-lock.json`. Local development against an unpublished Aurora uses `npm link`, which is never committed.
- Aurora is a `0.x` library, so every upgrade is its own change: bump the pin, run the full Docs gate (`npm run check:docs`, `npm run build --workspace=re-flux-docs`) and note in the commit which Aurora changelog entries were read.
- Aurora declares `@re-code/flux` and `rxjs` as optional peers. The docs app resolves one Flux copy (see `scripts/check-single-flux.mjs`); do not install a second registry copy of Flux.
- Aurora 0.3.0 brings its own nested `@re-code/basics@0.1.0`. The docs app uses `@re-code/basics@~0.2.1` directly; the two copies are independent and must not share objects.

## Using Aurora in the docs

The Vue glue lives in `apps/docs/src/aurora` and is limited to functions and directives. There are no Vue wrapper components for `au-*` elements.

- **Tags:** write `<au-button>` directly. `vite.config.ts` marks every `au-` tag as a custom element, and `aurora-vue.d.ts` types them for `vue-tsc` from Aurora's own `@re-code/aurora/vue` declarations (`npm run check:aurora-types`, with `--self-test`).
- **Registration:** import per-component subpaths (`@re-code/aurora/actions/au-button`). The shell components load from `register-shell.ts`, called after `app.mount()`, with dynamic `import()`. Never import Aurora's `loader` or `utilities.css`.
- **Properties and attributes:** primitives work either way. Bind non-primitive values as properties (`:items.prop="items"`). Use plain attributes for ARIA and data attributes. Take constants from Aurora (`BUTTON_VARIANTS.ghost`).
- **Events:** `@click` and `@input` are native and composed. Aurora's own events are `@au-open`, `@au-close`, `@au-tab-change` and so on. Read the value from `($event.target as HTMLAuInputElement).value`.
- **Two-way binding:** Vue's `v-model` does not support custom elements. Use `v-au-model="[value, (next) => (value = next)]"`, `v-au-model:checked="[on, (next) => (on = next)]"` for switches and checkboxes, and add `.change` for radio groups and selects. The directive writes DOM properties and listens to `input` (or `change`).
- **Slots for text:** copy goes in slots and props carry only configuration, so a prerendered page still shows its text before the elements upgrade. `_aurora.scss` reserves the box of an un-upgraded host.
- **Never bind `class` on an `au-*` host.** Style through a wrapper element, `::part` or documented custom properties. `npm run check:aurora-glue` enforces this.

## Motion

- **One source.** Scenes read motion preferences from `motion/siteMotion.ts` (`getSiteMotion()`) or, per element, from `useMotionGate(elementRef)`. It folds the OS preference, page visibility, element visibility and the header's **Pause motion** switch into one decision. Never read `prefers-reduced-motion` with `matchMedia` in a component, and never call `requestAnimationFrame`: use `nextFrame()` or `frameCoordinator` (`npm run check:site-motion`).
- **Tokens.** Durations are `--rx-motion-instant` (100 ms), `--rx-motion-quick` (160), `--rx-motion-standard` (240) and `--rx-motion-deliberate` (420). Easings are `--rx-ease-standard`, `-enter`, `-exit` and `-move`. `motion/tokens.ts` holds the TS twin of each curve and the `springPresets`; `tests/docs/motionTokens.test.ts` keeps the two equal within 0.02. The older `--rx-motion-duration-*` tokens are deprecated.
- **Colours in scenes.** SVG attributes use `var(--rx-viz-*)`. Canvas code calls `readCanvasPalette()` from `motion/palette.ts`. The hex values live only in `styles/abstracts/_tokens.scss`, and `npm run check:hex-literals` fails on a hex in a `.vue` or `.ts` file.
- **Checks.** `npm run check:docs-e2e` runs the routes with motion allowed and reduced, scans with axe, and counts `requestAnimationFrame` (peak outstanding must be 1; no frames after Pause motion).
