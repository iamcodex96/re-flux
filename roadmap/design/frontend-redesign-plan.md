# Frontend redesign: execution plan (deferred until Aurora is ready)

| Status | Written | Source proposal | Back to |
|---|---|---|---|
| **Deferred. Not started.** | 2026-11-23 | [`frontend-design-proposal.md`](./frontend-design-proposal.md) (rev 2) | [roadmap](../../roadmap.md) · [Aurora/Basics wishlist](./aurora-basics-wishlist.md) |

This file turns the design proposal into an ordered plan. **Nothing in it starts until the Aurora readiness gate (section 1) is open.** The owner's decision: the redesign is built on `@re-code/aurora` and `@re-code/basics`, so both libraries must be completed first and the front is built afterwards. Aurora is built on demand, one roadmap step per session, in its own repository; this repository never implements Aurora components.

The proposal stays the source of truth for the **what** (concepts C1 to C12, component mapping, the criteria of each `DESIGN-*` item). This plan owns the **when and in what order**, and it overrides the proposal where the situation changed (section 3).

## 1. The Aurora readiness gate

The redesign starts only when **every row below is released in an Aurora beta that is published to the npm registry** (the exact version is then pinned in `apps/docs/package.json`). A row counts as done when Aurora's own definition of done is met for it (its roadmap step is ticked and it ships in that beta), not when a branch exists.

Because the owner wants everything in Aurora first, **the interim shims of the proposal (`DESIGN-A08`, at most four `rx-shim-*` components and `check-aurora-shims.mjs`) are not built**. If one row is later waived by the owner, that row alone falls back to the shim contract in proposal section 3A.5, and the item `DESIGN-A08` is reopened for it.

Rows use the Aurora roadmap (`re-aurora/docs/ROADMAP.md`, `main`) as it stands after the requests of 2026-11-23. The `AURORA-*` ids are the ones used in the proposal.

| # | Proposal id | What the redesign needs | Where it is in Aurora's roadmap | Redesign items that need it |
|---|---|---|---|---|
| 1 | AURORA-PKG-001 | A published beta (proposal default: `0.1.0-beta.0`, `beta` dist-tag, pinned exactly) | Phase 6, "publish a beta" item. Needs the Aurora owner's explicit approval, because the roadmap previously excluded publishing | everything (A01) |
| 2 | AURORA-PKG-002 | A single Flux copy: `@re-code/flux` and `rxjs` as optional peers, plus a runtime check | Step 8, "Single Flux copy" | A02, 005, 011, A09 |
| 3 | AURORA-ACT-001 | `au-button` ARIA state passthrough and link mode | Step 7, first item | 003, 005, 007, A06 |
| 4 | AURORA-NAV-001 | `au-tabs` with an indicator slot and change event | Step 5 | 007, 009, 010 |
| 5 | AURORA-OVL-001 | `au-popover` and `au-tooltip` | Step 4 | 005, 006, 009 |
| 6 | (dialog) | `au-dialog` | Step 4 | 013, A09 |
| 7 | AURORA-OVL-002 | `au-toast` and the live-region announcer | Step 4 and Step 8 | 009 (copy feedback), A06 |
| 8 | AURORA-ICON-001 | `au-icon` build and chunk cost fixed, Lucide mapping for the 70 MDI names | Step 8, "`au-icon` build and chunk cost" and "Lucide mapping" | A05 |
| 9 | (utilities) | Selective generation of the utilities (`utilities.css` is about 36 KB gzip) | Step 8 | A06, entry budget |
| 10 | AURORA-FRM-001 | Segmented control (proposal asked for an appearance of `au-radio-group`; Aurora planned `au-segmented-control`. Either satisfies it) | Step 7 | A06 (button toggles) |
| 11 | AURORA-FRM-002 | `au-slider` | Step 7 | 010, A06 (about 7 ranges) |
| 12 | AURORA-NAV-002 | `au-navbar`, `au-sidebar-nav`, `au-breadcrumb`, `au-toc` | Step 5 | A06, 007, 008 |
| 13 | (data display) | `au-code-block`, `au-divider`, `au-avatar`, `au-chip`, `au-accordion`, `au-stat`, `au-list`, `au-table`, `au-skeleton` | Step 6 | 009, A06 |
| 14 | (form and action) | `au-menu`, `au-drawer`, `au-combobox`, `au-number-input`, `au-field`, `au-splitter` | Step 7 | 013, A06 |
| 15 | AURORA-SSR-001 | Prerender and hydration story, attribute-based hydrated flag | Step 8 | ENG-HISTORY |
| 16 | AURORA-FLX-001 | Flux motion for components with a motion-off switch and documented animated parts | Step 8 | A09 |
| 17 | AURORA-DOC-001 | Custom Elements Manifest plus Vue-friendly types | Step 8 | A03 |
| 18 | (foundations) | Observation controllers, live-region announcer, clipboard service, focus helpers, tokens (info colour, code surface, monospace, elevation, focus ring) | Step 8 | 003, 009, A04 |

**Row 6 note.** In the proposal `au-dialog` was the only hard blocker (DESIGN-013 and, through it, A09). It exists in Aurora only as unfinished work, so it is the first thing to confirm when checking the gate.

**Gate check (do this, in order, when the owner says Aurora is ready).**
1. `npm view @re-code/aurora versions dist-tags --json` shows the beta. Install it in a scratch directory and list its `exports`.
2. For each row 3 to 18, confirm the tag or subpath export exists in the installed package (not in the Aurora source tree), and that its docs or stories show the contract of the proposal sketch (3A.4). Record anything that differs in a table at the end of this file.
3. Confirm `@re-code/flux` resolves to one copy when the docs alias is applied (this is the first half of A02).
4. Confirm Basics is at a published version that has every function wanted by A07 (the docs already consume `@re-code/basics@~0.2.1`, see section 3).
5. Settle the open questions of section 5. Only then open Stage 1.

## 2. Stages and order

Every stage keeps the shared gates of proposal section 5.2 (docs gate, token check, entry budget, reduced motion, axe with 0 serious or critical violations, copy only in `en.json`, manual checks) plus the repository's code gate when `src/` is touched.

### Stage 0. Prepare (no product change)

**Done 2026-11-29.** Gate check recorded in section 7, entry budget re-baselined (section 3), and `ENG-FONTS`, `ENG-LOCALE`, `ENG-META`, `ENG-HISTORY` and `ENG-BUDGET` filed in `roadmap/` and `roadmap.md`. The `ENGINE-*` items are filed when their stage starts.

| Task | Output |
|---|---|
| Run the gate check above | A short table appended to this file: each row, the released version, differences |
| Re-baseline the entry budget | The proposal's baseline (98 908 B JS, 81 157 B CSS gzip, from the 2026-11-22 dist) predates the Vue, Vite, router, Pinia and `vue-tsc` upgrades (CHORE-008, which made the bundle about 2.6% smaller). Measure again with the command in proposal 5.2 before the first item |
| File the unfiled engineering items | Create real items (file plus roadmap row) for `ENG-FONTS`, `ENG-LOCALE`, `ENG-META`, `ENG-HISTORY` and a size budget item. `ENG-ICONS` is `DESIGN-A05` |
| File the engine items | `ENGINE-A` to `ENGINE-D` become `API-00x` items only when the stage that needs them starts (section 4) |

### Stage 1. Integration prerequisites (proposal "Phase 0")

**Done 2026-11-29 on branch `feat/redesign-stage-0-1`** (A01, A03, A02, A07, A04, A05). The e2e criteria of A03, A04, A05 and A07 are checked by hand in the browser and stay open until `DESIGN-002` provides the Playwright harness. Notes: Aurora's own `mdi-map` was used for the MDI to Lucide mapping (it differs from the proposal table in a few entries, for example `replay`, `restart`, `chart-bell-curve`); the icons are registered by name in `apps/docs/src/aurora/register-icons.ts` instead of enabling Aurora's autoload; `@lucide/icons` is pinned to `1.65.0`, the version Aurora pins.

Order: **A01, then A03 and A02, then A04, then A05, then A07.** A07 (Basics) has no Aurora dependency and can run in parallel with anything.

| Item | Title | Score | Depends on (revised) |
|---|---|---|---|
| DESIGN-A01 | Deliver Aurora as a registry beta, pinned exactly | 40 | The gate |
| DESIGN-A02 | One Flux: alias `@re-code/flux*` to source, dedupe `rxjs`, single-coordinator check | 36 | A01, DESIGN-002 |
| DESIGN-A03 | Vue integration glue: `isCustomElement`, registration, `vAuModel`, types, `:not(:defined)` placeholders | 32 | A01 |
| DESIGN-A04 | Docs theme over Aurora dark (`--rx-*` to `--aurora-*`), fonts, contrast floor | 28 | A01, A03 |
| DESIGN-A05 | Icons: MDI to Lucide through `au-icon`; drop `@mdi/font` and Material Symbols | 28 | A03, A04 |
| DESIGN-A07 | Basics adoption in the docs app | 20 | none |
| ~~DESIGN-A08~~ | ~~Aurora shims~~ | n/a | **Not built** unless a row of the gate is waived |

### Stage 2. Foundations (proposal "Phase A")

**In progress on branch `feat/redesign-stage-2` (2026-11-29).** Done: `DESIGN-002` (e2e and axe harness, `npm run check:docs-e2e`), `DESIGN-001` (real telemetry, idle-gated start per Q5, scroll cue button) and most of `DESIGN-003` (site motion source, `useMotionGate`, header Pause motion switch as `au-button aria-pressed`, no raw `requestAnimationFrame` outside the benchmark environment). `DESIGN-004` is done except AC-5 (the label font-size floor, left out on purpose because it visibly resizes Home's micro-labels): motion and viz tokens, `readCanvasPalette()` and `check-hex-literals`. Open and left annotated, not closed: `DESIGN-003` AC-6 and AC-7 (`MotionStage`, `PlaybackControls`) and the `VisualLabFeaturedStage` FPS move (`bindCanvas` does not pass the frame tick) need a visual decision, because they add a controls bar to the stages; `DESIGN-004` AC-5 needs one too (it resizes Home's micro-labels). `DESIGN-A06` is done on `feat/redesign-a06-docs` except two criteria: all five routes (Docs, Playground, Visual Lab, Home, Benchmarks) use `au-*` parts and native structure, `UiPrimitives.ts`, `ui-components.d.ts`, `_ui-primitives.scss` and the registration loop are deleted, no `.ui-*` selector remains, and `check-ui-framework.mjs` enforces that. Decisions: structure Aurora does not cover (grid, card parts, divider, accordion, progress, list, range, segmented group) is native HTML in `styles/components/_native.scss`; the docs utilities stay docs-owned (`base/_utilities.scss`, about 1.3 KB gzip, no `utilities.css` import), so the 8 KB limit holds without Aurora's generator; the gesture axis control is an interim group of pressed `au-button`s until AURORA-FRM-001. Spacing utilities are generated from `@re-code/aurora/scss/utilities` (spacing family, base plus the 960 px `md` variant, scale pointed at the docs spacing tokens, about 3.4 KB gzip; Vite uses `NodePackageImporter`); the docs' breakpoints already match Aurora's `md` by passing 960 px to the generator. Flex helpers stay docs-owned because Aurora's flex family emits quoted values (`align-items: "center"`), which browsers drop: report to Aurora. A 16-route, two-width layout dump before and after showed no change; two dead rules that the old `!important` utilities had hidden were deleted so the rendering stayed identical. Entry after A06: 97 586 B JS and 35 261 B CSS gzip (the first-load total is 1.3 KB below the pre-A06 total). `DESIGN-005` is done (governor core with unit tests, lazy `quality` wiring on `metrics$`, `QualityChip` in the featured stage, particle counts on the Home previews, a docs paragraph, and e2e for throttling and Still image); the governor chunk is 692 B gzip. Decisions recorded while building: Home's remaining micro-label contrast findings are a ratchet list in `scripts/data/docs-e2e-known-violations.json` (it can only shrink; the `--font-size-micro` floor of `DESIGN-004` AC-5 is what removes them); `matchMedia` for reduced motion is also read in `motion/pageMotion.ts` because the switch lives in the entry bundle and may not import rxjs.

| Item | Title | Score | Depends on (revised) |
|---|---|---|---|
| DESIGN-002 | Docs e2e smoke plus axe harness, with the RAF-peak and single-coordinator checks | 28 | A01 (axe must see Aurora's open shadow roots) |
| DESIGN-001 | Make the hero telemetry real; start on visibility; fix the hash anchor | 40 | DESIGN-002 for its e2e criteria |
| DESIGN-003 | Site motion source: `useMotionGate`, Pause-motion switch, no raw RAF | 30 | DESIGN-002 |
| DESIGN-004 | Engine-twin motion tokens, canvas palette, hex-literal check | 24 | A04 |
| DESIGN-005 | Quality governor plus the quality chip | 28 | DESIGN-003, A02 |
| DESIGN-A06 | Retire `UiPrimitives` and the `_ui-primitives.scss` file; selective utilities; route by route | 14 | A03, A04, A05 (DOCS-004 is done) |

DESIGN-A06 is the largest item (34 primitives, about 410 tags). It migrates one route at a time and each migration is its own commit with the contract scripts of that route updated in the same change.

### Stage 3. Signature experiences (proposal "Phase B")

**In progress on branch `feat/redesign-stage-3` (2026-11-29).** `DESIGN-007` is done: the Playground header holds a compact module switcher (previous and next as `RouterLink`s, no wrap, plus a native `<details>` "All modules" disclosure that closes on Escape and on navigation), the workbench starts inside the first 1366x768 viewport, and the full module index sits below the workbench through a shared `PlaygroundModuleList` component. There is no separate `/playground` landing route (it redirects to Animation), so the index below the workbench is the only full index. Not done: `flip()` on the switcher (a polish item, left for DESIGN-014). New e2e scenario covers AC 1 to 3; `check-playground-layout.mjs` is updated. `DESIGN-008` is done: the Home story is one `Timeline` of four chapter tweens scrubbed by `createScrollTrigger({ timeline })`, a `ChapterRail` (buttons with `aria-current="step"` plus a native `<progress>`, reached by `scrollIntoView`, no hashes), the four principles merged into the chapters (the standalone section and its stylesheet are gone, so Home has five sections) and the principle illustration as each chapter's poster where the stage is not pinned (narrow screens, reduced motion, Pause motion). The chapter stage itself is still the existing kernel visual; the per-chapter stage scenes of storyboard C3 (a bar timeline, a stream graph, a path and canvas sprite) are not built, and neither is the governor-tier richness switch: both need a visual decision and are left for a follow-up. E2e covers AC 1 to 5; `check-home-experience.mjs` is updated. `DESIGN-006` is done: a header Telemetry toggle opens a dock (`au-popover`, loaded on first interaction, 1.3 KB gzip chunk, not in the entry) with the frame clock state (Running or Idle), the frame rate, a sparkline of frame work with a text summary, and the live sources from a small registry (`motion/sources.ts`, filled by `useMotionSource` in the Visual Lab featured stage, the Spring and Tween panels and the Timeline playground). The dock reads `metrics$` only while it is open, so it never keeps the clock alive; e2e covers AC 1 to 3 and 5, and a unit test keeps every registered primitive name a public export. Gaps: `useMotionSource` is not in every scene yet (it is meant for `MotionStage`, which is still the open DESIGN-003 AC-6), and the mobile bottom sheet is not built (at 320 px the dock is a viewport-wide popover with no overflow). `DESIGN-009` is done for the main surfaces: a hand-rolled TS, bash and JSON tokenizer (round-trips every Code in Motion snippet exactly), `CodeBlock` with `role="spinbutton"` numbers (arrows, Shift times ten, drag on fine pointers, a native number input on coarse ones, a throttled polite announcement), `CopyButton` through a shared `useCopyFeedback`, and `--rx-syntax-*` tokens. The Code in Motion spring snippet and the Spring and Tween playground modules use it: scrubbing retargets the live spring in flight and Copy keeps the scrubbed values. The tokenizer plus `CodeBlock` chunk is 2.7 KB gzip, no new dependency. Gaps: the Timeline playground and the other Docs code windows still use plain `<pre>`, and the easing-name listbox (storyboard C4 step 2) is not built. `DESIGN-010` is done: `/playground/easings` is now the Motion Design Lab with `au-tabs` for Curve and Spring (`au-tab` and `au-tab-panel` load before `au-tabs`, because loading them in parallel races on a cold load and leaves the tabs disabled). Curve: a bezier editor whose handles are focusable and keyboard-operable (arrows, Shift times ten) next to four native range inputs, the engine's named `Easings` as presets, three previews (DOM, SVG path, Canvas 2D) fed by one eased value, and `cubicBezier(...)` and CSS `cubic-bezier()` exports. Spring: a stiffness and damping pad (puck with keyboard and pointer, critical-damping curve and text-labelled regions) plus the two range inputs, a damping-ratio readout, a live `RetargetableMotion` preview that retargets while you drag, the sampled `stepSpring` response plot, and spring options and CSS `linear()` exports (at most 40 stops, last stop 1, sampled through the engine). Under reduced motion the previews show the start and end poses and schedule no frames. The route chunk is 5.4 KB gzip; unit tests cover the `linear()` export and damping regions, e2e covers AC 2 to 4. Gaps: no governor-tier switch of the previews (all three run at every tier), no `draggable()` adapter or `projectInertiaTarget` throw on the puck, and the old sample table and `EasingCurve` card were dropped. Stage 3 is complete; the merge decision follows `check:all`.

**Stage 3 gaps (parts of the C-specs not built, one line each; Stage 3 merged 2026-11-29):**

- DESIGN-007: `flip()` on the module switcher (left for DESIGN-014).
- DESIGN-007: no separate `/playground` landing route exists (it redirects to Animation), so there is no "full index at the top" variant.
- DESIGN-008: the per-chapter stage scenes of C3 (bar timeline, stream graph, spring-versus-scrub contrast, path plus canvas sprite); the existing kernel visual stays. Needs a visual decision.
- DESIGN-008: the quality-tier switch of stage richness (T3/T2 full, T1 SVG only, T0 posters).
- DESIGN-008: `reducedMotion: 'finish'` for chapter 03's spring (it is not built, since chapter 03 has no own spring).
- DESIGN-006: the mobile bottom sheet for the dock (it is a viewport-wide popover with no overflow).
- DESIGN-006: `useMotionSource` registration in every scene (only four register; it belongs in `MotionStage`, the open DESIGN-003 AC-6).
- DESIGN-009: scrub bindings in the Timeline playground and the other docs code windows (they keep a plain `<pre>`).
- DESIGN-009: the easing-name listbox inside the snippet (C4 step 2).
- DESIGN-009: coalescing scrub retargets to one per frame at governor tiers T0 and T1.
- DESIGN-010: the quality-tier switch of the three previews (all run at every tier).
- DESIGN-010: the `draggable()` adapter and the `projectInertiaTarget` throw on the pad's puck.
- DESIGN-010: the old sample table and `EasingCurve` card were dropped from the easings page.
- DESIGN-003 AC-6 and AC-7 (`MotionStage`, `PlaygroundControls`) and DESIGN-004 AC-5 stay open and need a visual decision.
- Aurora: the flex utilities emit quoted values, so the docs keep their own flex helpers (to report upstream).

| Item | Title | Score | Depends on (revised) |
|---|---|---|---|
| DESIGN-007 | Playground IA: workbench first, compact module switcher | 24 | DESIGN-002, A06 |
| DESIGN-008 | The page is the timeline | 21 | DESIGN-003, DESIGN-004, A06 |
| DESIGN-006 | Telemetry Dock | 18 | DESIGN-003, DESIGN-005 |
| DESIGN-009 | `CodeBlock` with tokenizer and scrubbable values | 18 | DESIGN-004 |
| DESIGN-010 | Motion Design Lab | 15 | DESIGN-004, DESIGN-009 |

With every Aurora component released, the "shim" and "native range" workarounds in the proposal's section 5.1a disappear: the dock and the quality menu use `au-popover`, the Lab tabs use `au-tabs`, and the ranges use `au-slider`.

### Stage 4. Big bets and integration showcase (proposal "Phase C")

**In progress on branch `feat/redesign-stage-4` (2026-11-29).** Started with the items that need neither a user decision nor the waived gate row 16: DESIGN-011, then DESIGN-013 and DESIGN-014. Not started on purpose: DESIGN-012 (three.js, question 6), DESIGN-A10 (question 3), DESIGN-A09 (blocked by row 16) and DESIGN-015 (needs ENGINE-A).

`DESIGN-011` is done: Home's hero is `HeroScene`, a render ladder chosen by the quality governor. Tier 0 is an inline-SVG poster that is always in the markup (and what first paint and the LCP see), tier 1 adds an SVG layer that follows the pointer through a `RetargetableMotion` spring, and tier 2 is a flow-field canvas (`createSteeringSwarm`, pointer and scroll influence, 110 agents at governor tier 3 and 60 at tier 2, `resizeCanvas` at a pixel ratio of at most 1.5). Tiers 1 and 2 are separate chunks (2.1 KB gzip together) loaded after the first idle callback; reduced motion, "Static" and hidden tabs keep the poster or pause. The fluid shader moved to the Visual Lab shaders page (`shader-fluid` is a selectable study there) and Home no longer mounts any WebGL. The Home chunk grew 0.5 KB. E2e covers AC 1 to 3 and the chunk budgets; `check-home-experience.mjs` and `check-visual-lab-complete.mjs` were rewritten for the ladder. Not measured: the Lighthouse LCP and CLS of AC 6 (descriptive only), and Tier 3 is reserved for DESIGN-012.

`DESIGN-013` is done: Ctrl/Meta+K, or `/` outside text inputs, opens a lazy `au-dialog` with a native combobox and a docs-owned listbox. The index is generated from the locale file by `scripts/build-search-index.mjs` (pages, playground modules, Visual Lab sections and every API entry; `check:docs` fails if the committed `generated/search-index.json` is stale) and ranks exact and prefix names above description matches. Choosing an API entry preselects it through router state; the "Pause all motion" action drives the header switch. Chunks: UI 1.9 KB and index 4.2 KB gzip, both outside the entry. Gaps: the FLIP-animated result list of C8 is not built (results appear without motion), and there is no visible header button for the shortcut (needs a visual decision).

`DESIGN-014` is done: View Transitions on route changes (feature-detected, skipped for reduced motion, paused motion, first load and same-path navigation, with the header on its own transition name), a decorative brand-mark ring that morphs through `bindSvgPathMorph` on every navigation (a small visible addition; revert by removing the `<svg>` in `App.vue`), and `flip()` on the Visual Lab filter grid. The chunk is 0.7 KB gzip and loads shortly after first paint. Gaps: the Playground switcher has no `flip()` because nothing in it changes position; the transition module installs 1.5 s after load, so a navigation before then is not animated; "route entrances are disabled while a transition runs" is only a `data-rx-transition` marker on `<html>` because no route entrance exists yet.

| Item | Title | Score | Depends on (revised) |
|---|---|---|---|
| DESIGN-011 | Hero render ladder, tiers 0 to 2 | 18 | DESIGN-005, A02, ENG-FONTS (soft) |
| DESIGN-013 | Command palette | 18 | ENG-META, ENG-LOCALE, DESIGN-002, A06, `au-dialog` in the pinned beta |
| DESIGN-A09 | Aurora and Flux choreography (C10) | 15 | A02, A06, DESIGN-003, DESIGN-013 |
| DESIGN-015 | Frame X-ray | 15 | ENGINE-A, DESIGN-006 |
| DESIGN-A10 | Integration lab `/visuals/stack` plus scoped theme preview (C11, C12) | 12 | A06, A07, question 3 |
| DESIGN-012 | three.js tier 3: `/visuals/three`, then Home promotion | 12 | DESIGN-011, question 6 |
| DESIGN-014 | Route and layout transitions | 9 | DESIGN-004, DESIGN-007 |

`three` remains the only new heavy runtime dependency. It ships lazy and capped at 170 KB gzip, on `/visuals/three` first.

### Items that may run before the gate (optional, owner's call)

By default the whole redesign waits for Aurora. Two items need nothing from Aurora and one fixes a real defect, so the owner may choose to pull them forward: **DESIGN-001** (the hero scroll cue `<a href="#home-story">` very likely misbehaves under hash routing; this is unverified in a browser) and **DESIGN-A07** (Basics). DESIGN-002 should wait for A01 because its axe runs must include Aurora's shadow roots.

## 3. What changed in this repository since the proposal was written

The proposal is dated 2026-11-22 (rev 2 on 2026-11-23). These facts changed before the redesign starts and override the proposal where they differ.

| Area | Then | Now |
|---|---|---|
| Engine roadmap | Phases 0 to 4 pending | **Done and merged to `main`** (PERF-002 to PERF-011, REFACTOR-003 to REFACTOR-005, API-001, UNIT, BENCH, CHORE). Sessions and worktrees closed |
| Docs dependencies | Older Vue, Vite, router, Pinia | CHORE-008 landed: `vue` 3.5.46, `vue-router` 5.5.1, `pinia` 4.1.0, `vite` 8.3.8, `@vitejs/plugin-vue` 6.0.11, `vue-tsc` 3.3.14. **Check the `isCustomElement` setup, hash history and the router-link `custom` slot against these versions in A03** |
| Entry budget baseline | 98 908 B JS and 81 157 B CSS | Re-measured in Stage 0 (2026-11-29, `0.5.0` build): **99 298 B JS** and **81 398 B CSS** gzip; after A06 the baseline is **97 572 B JS** and **31 842 B CSS**; it was **100 965 B JS** and **33 163 B CSS** after DESIGN-005 ( it was 100 040 B and 32 751 B after A05) (the Aurora shell, about 23.7 KB gzip, loads as its own lazy chunk). The entry is now `index-*.js` + `app-*.js` + `useApi-*.js`; the measuring command in proposal 5.2 was updated |
| Basics | `@re-code/basics@~0.1.0` | The repository already uses `@re-code/basics@~0.2.1` (dev-only in the library, in `apps/docs/package.json`), with `percentile`, `median` and the deviation helpers consumed by the benchmarks and the Benchmark Lab. **A07 is partly done: its scope is the remaining hand-rolled helpers**. Use the `~0.2.1` line, not `~0.1.0` |
| Library depends on Basics? | open | **No.** CHORE-011 decided against a runtime dependency (adoption made bundles 150 to 450 bytes larger and thin wrappers 2 to 5% slower). The decision is recorded in its file; this redesign adopts Basics in the docs app only, as A07 says |
| Lint | none | Biome lints and formats the library. **`apps/docs` is not covered.** Add it in A06 or as a separate small item, so migrated routes are held to the same rules |
| Contract scripts | many assert source text | DOCS-004 cleaned the Benchmark Lab only. The other `check-*.mjs` scripts remain and are replaced route by route in A06 and in the items that touch their route |
| Browser benchmarks | manual in the page | `npm run bench:browser` runs the Lab headlessly, and it counts forced layout and style recalculation. Use it for the performance claims of DESIGN-005, DESIGN-011 and DESIGN-012 instead of inventing a harness |
| Engine items | proposed | ENGINE-A (per-phase timings) must keep the PERF-007 phase semantics and add no allocation per frame (now measurable); ENGINE-D (split FLIP) builds on PERF-010's batched `flip()` |
| Known finding | not in the proposal | `followSvgPath$` calls `getPointAtLength` three times per emission and its cost grows with path complexity (about 26 ms per call at 2,000 segments, on a loaded machine). Any redesign scene that follows a long path should cap path complexity or wait for a table-based option |

## 4. Engine items this plan may need

| Item | Needed by | Filed when | Constraint |
|---|---|---|---|
| ENGINE-A: opt-in per-phase timings in the coordinator metrics | DESIGN-015 and a better governor signal | Before Stage 4 | Measure only while `metrics$` is observed; no allocation per frame; passes the performance gate |
| ENGINE-B: element-visibility motion source | DESIGN-003, then library users | After DESIGN-003 proves the shape | Tree-shakable, DOM adapter only |
| ENGINE-C: frame-budget operator | DESIGN-005 | After one release of docs-side use | Unit tests for oscillation |
| ENGINE-D: split `flip()` into capture and play | DESIGN-014 | With Stage 4 | Additive; `flip()` unchanged |

**Open engineering decision that interacts with this plan: dropping RxJS from the engine.** If the owner takes it, the Flux motion contract of Aurora (row 16) and Aurora's optional `rxjs` peer (row 2) should be revisited together, because the public streams are RxJS observables today. Decide it before DESIGN-A09, and preferably before Aurora publishes its Flux integration. It needs a measurement phase first (bundle size and per-frame cost of the RxJS pieces actually used).

## 5. Decisions the owner still owes

Defaults are in the proposal (section 6) so work can start without an answer, but these must be explicit before Stage 1:

1. **How Aurora is delivered:** a beta on npm with the `beta` dist-tag and an exact pin (recommended), or a GitHub Release tarball. Never `file:`, `link:` or a git specifier. Publishing needs the owner's explicit approval.
2. **Theme:** keep the shell dark-only (recommended; `check-dark-theme-only.mjs` records the decision), with the Aurora theme switcher only as a scoped preview in the integration lab (A10).
3. **Vue wrappers or raw `au-*` tags plus glue:** raw tags and glue (recommended, matches Aurora's "no framework wrappers" rule).
4. **Animation math in demos:** use the engine's own `clamp` and `lerp` (recommended; Basics' `clamp` throws on inverted bounds and the demos teach Flux).
5. **First-scroll motion gate:** whether the telemetry stage may start without it (`check-home-experience.mjs:46` records the gate). Recommended: yes for the telemetry stage only.
6. **three.js or a lighter compatible library** for tier 3 (recommended: three.js, with the one-hour OGL spike optional).
7. **How strictly "utilities come from Basics" applies** (recommended: no hand-rolled helpers, but plain array built-ins stay).
8. **Header "Pause motion" switch:** keep and persist (recommended).

## 6. Order in which Aurora should be built

This is the order the proposal recommends for the owner's Aurora sessions, ranked by how much of the redesign each unblocks. Aurora's own roadmap decides the real order; the gate only needs all of it.

1. Beta delivery and the single-Flux guarantee (rows 1, 2).
2. `au-button` ARIA state and link mode (row 3): a small change to an existing component that unblocks the most call sites.
3. `au-tabs` and the navigation set (rows 4, 12).
4. Overlays: `au-popover`, `au-tooltip`, `au-dialog`, `au-toast` and the announcer (rows 5, 6, 7).
5. Icon cost and the utilities generation (rows 8, 9).
6. Data display, form and action additions (rows 10, 11, 13, 14).
7. Prerender, Flux motion and the Vue types (rows 15, 16, 17), plus the remaining foundations (row 18).

## 7. Gate check log

Filled in when the owner says Aurora is ready (Stage 0). One line per row: released version, subpath or tag found, difference from the sketch in proposal 3A.4, and the verdict (`ok`, `differs, accepted`, `waived`).

| # | Verdict | Version and evidence | Notes |
|---|---|---|---|
| 1 | ok | `@re-code/aurora@0.3.0`, npm `latest` (no `beta` tag; pin exactly) | Published 2026-11-28/29. |
| 2 | ok | Optional peers `@re-code/flux ^0.5.0-beta.0` and `rxjs`; duplicate-copy warning in `integrations/flux/registry` | Not yet tried with the docs alias (A02). |
| 3 to 7, 10 to 12 | ok | Tags and subpath exports present in the tarball | Contracts not yet checked in a browser. |
| 8 | ok | `./icons/mdi` map covers all 70 `mdi-*` names used in `apps/docs/src` | |
| 9 | partly | `utilities/base.css` (7 KB gzip) and `responsive.css` (29 KB gzip); full file still 36 KB gzip | Selective generation not verified. |
| 13, 14 | ok | `au-stat`, `au-list`, `au-table`, `au-skeleton`, `au-menu`, `au-combobox`, `au-number-input`, `au-field`, `au-splitter` present | `au-drawer` is `au-dialog placement="start\|end\|top\|bottom"` (owner accepted). Drawer focus trap and scroll lock on mobile unverified. |
| 15 | **waived (tech debt)** | Aurora roadmap item still open; the package uses the Stencil `hydrated` class, no attribute flag | Owner decision 2026-11-29: revisit later. Reopens `DESIGN-A08` for this row only, or wait for Aurora. |
| 16 | **waived (tech debt)** | Aurora roadmap item still open; only `au-skeleton` has an animation prop | Owner decision 2026-11-29: revisit later. Blocks `DESIGN-A09` until released. |
| 17 | ok | `custom-elements.json` and `./vue` types in the tarball | |
| 18 | ok | `./observers`, `./announcer`, `./clipboard`; info, code-surface, mono, elevation and focus-ring tokens | |
| Basics | ok | `@re-code/basics@0.2.1` (130 exports, all P0 present) | `format` and `stripIndent` not exported (`interpolate` and `dedent` exist). |
| `au-spinner`, `au-link` | deferred by Aurora | Not required by the gate | `au-button loading` and a plain `<a>` cover the cases. |
