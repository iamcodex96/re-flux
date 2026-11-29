# ENG-LOCALE — Split `en.json` per route instead of importing it eagerly

| Category | Impact | Risk | Effort | Priority score | Phase | Depends on |
|---|---|---|---|---|---|---|
| Docs / Performance | 3 | 3 | 3 | **18** | 5 (redesign, Stage 0) | none (DESIGN-013 and the command palette index wait for it) |

Priority = (Impact + Risk) × (6 − Effort). Back to the [roadmap](../roadmap.md). Filed 2026-11-29 from the placeholder in [`design/frontend-design-proposal.md`](./design/frontend-design-proposal.md).

## Status

**Filed, not started.**

## Problem

`apps/docs/src/locales/en.json` is 219 002 bytes raw and `apps/docs/src/stores/app.ts` imports it eagerly (`import en from '../locales/en.json'`), so every route pays for all copy.

## Evidence

- `apps/docs/src/stores/app.ts` and its `@ref:` resolver.
- `scripts/check-locale-common.mjs` and the contract scripts that read `en.json`.

## Scope

- Keep a small common namespace in the entry and load route namespaces lazily with the route chunk.
- Keep the `@ref:app.view.common.*` aliases working across namespaces.
- Do not change copy. Copy stays only in `en.json` files.

## Non-goals

- No visual redesign: that belongs to the DESIGN items.

## Acceptance criteria

Every box must be checkable by running the named command or inspecting the named file.

- [ ] The entry JS gzip total drops by at least the size of the non-common namespaces, measured with the ENG-BUDGET script.
- [ ] `npm run check:docs` and `npm run check:locale-common` pass; every route renders the same text as before (route smoke).
- [ ] No route shows a missing key.
- [ ] Docs gate: `npm run check:docs` and `npm run build --workspace=re-flux-docs` pass.
