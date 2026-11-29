# ENG-FONTS — Self-host the docs fonts and drop the Google Fonts links

| Category | Impact | Risk | Effort | Priority score | Phase | Depends on |
|---|---|---|---|---|---|---|
| Assets / Performance | 3 | 2 | 2 | **20** | 5 (redesign, Stage 0) | DESIGN-A04 |

Priority = (Impact + Risk) × (6 − Effort). Back to the [roadmap](../roadmap.md). Filed 2026-11-29 from the placeholder in [`design/frontend-design-proposal.md`](./design/frontend-design-proposal.md).

## Status

**Filed, not started.**

## Problem

`apps/docs/index.html` loads Inter, JetBrains Mono and the Material Symbols stylesheet from Google Fonts (lines 8 to 11), three third-party requests before first paint. Aurora declares Lato and Montserrat stacks but ships no font files, and the docs theme will override `--aurora-font-family-*` to Inter and JetBrains Mono (DESIGN-A04).

## Evidence

- `apps/docs/index.html`: the two `preconnect` and two stylesheet links to Google.
- `apps/docs/src/main.ts`, `apps/docs/src/styles`.

## Scope

- Self-host subsetted Inter and JetBrains Mono as woff2 under `apps/docs/public/fonts` (Latin subset, variable weight if the size is lower).
- Preload one weight of each, `font-display: swap`, a size-adjusted fallback to avoid layout shift.
- Remove the Google Fonts links, including the unused Material Symbols stylesheet (DESIGN-A05 removes its orphan CSS class).

## Non-goals

- No visual redesign: that belongs to the DESIGN items.

## Acceptance criteria

Every box must be checkable by running the named command or inspecting the named file.

- [ ] `grep -n "fonts.g" apps/docs/index.html` returns nothing.
- [ ] No request to a third-party host on first load of `/` (read it from the request log).
- [ ] Entry budget gate of proposal 5.2 holds; the font bytes are reported separately.
- [ ] CLS on the Home route does not increase.
- [ ] Docs gate: `npm run check:docs` and `npm run build --workspace=re-flux-docs` pass.
