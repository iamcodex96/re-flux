# ENG-HISTORY — History-mode routing and prerendered docs pages

| Category | Impact | Risk | Effort | Priority score | Phase | Depends on |
|---|---|---|---|---|---|---|
| Docs / Delivery | 3 | 4 | 4 | **14** | 5 (redesign, Stage 0) | ENG-META, DESIGN-A03 |

Priority = (Impact + Risk) × (6 − Effort). Back to the [roadmap](../roadmap.md). Filed 2026-11-29 from the placeholder in [`design/frontend-design-proposal.md`](./design/frontend-design-proposal.md).

## Status

**Filed, not started.**

## Problem

The docs use `createWebHashHistory` (`apps/docs/src/router/index.ts`), so routes are not crawlable and the hero scroll cue `<a href="#home-story">` very likely clashes with hash routing (unverified in a browser). Prerendered HTML would contain un-upgraded `<au-*>` tags because Aurora has no attribute hydration flag yet (gate row 15, waived as tech debt on 2026-11-29).

## Evidence

- `apps/docs/src/router/index.ts`, the GitHub Pages route fallback (`check-built-route-fallback.mjs`).

## Scope

- Decide history mode against the Pages fallback, then prerender the docs routes.
- Follow the rule for pages with Aurora: text goes in slots, props carry only configuration, `:not(:defined)` placeholders reserve size (CLS at most 0.02).
- If Aurora row 15 is still open, reopen DESIGN-A08 for that row only.

## Non-goals

- No visual redesign: that belongs to the DESIGN items.

## Acceptance criteria

Every box must be checkable by running the named command or inspecting the named file.

- [ ] Routes resolve without a hash and survive a reload on Pages.
- [ ] Prerendered HTML contains the page text without JavaScript.
- [ ] CLS on Home and one docs page is at most 0.02.
- [ ] Docs gate: `npm run check:docs` and `npm run build --workspace=re-flux-docs` pass.
