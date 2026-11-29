# ENG-META — Per-route `<title>` and description

| Category | Impact | Risk | Effort | Priority score | Phase | Depends on |
|---|---|---|---|---|---|---|
| Docs / SEO and accessibility | 2 | 2 | 2 | **16** | 5 (redesign, Stage 0) | none |

Priority = (Impact + Risk) × (6 − Effort). Back to the [roadmap](../roadmap.md). Filed 2026-11-29 from the placeholder in [`design/frontend-design-proposal.md`](./design/frontend-design-proposal.md).

## Status

**Filed, not started.**

## Problem

`apps/docs/index.html` has one static `<title>` and one description for every route, and `apps/docs/src/router/index.ts` defines no route meta. A screen reader user and the browser history cannot tell routes apart.

## Evidence

- `apps/docs/src/router/index.ts`, `apps/docs/index.html`.

## Scope

- Add `meta.title` and `meta.description` (as locale keys, not literals) to every route and update `document.title` and the description tag after each navigation.
- Announce the route change for assistive technology through Aurora's announcer when it is adopted (DESIGN-A03).

## Non-goals

- No visual redesign: that belongs to the DESIGN items.

## Acceptance criteria

Every box must be checkable by running the named command or inspecting the named file.

- [ ] Every route has a distinct title; a unit test covers the title resolver.
- [ ] Copy lives only in `en.json`.
- [ ] `npm run check:docs` passes.
- [ ] Docs gate: `npm run check:docs` and `npm run build --workspace=re-flux-docs` pass.
