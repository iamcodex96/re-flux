# ENG-BUDGET — A script that measures the entry and first-load budget

| Category | Impact | Risk | Effort | Priority score | Phase | Depends on |
|---|---|---|---|---|---|---|
| Tooling / Performance | 3 | 2 | 2 | **20** | 5 (redesign, Stage 0) | none |

Priority = (Impact + Risk) × (6 − Effort). Back to the [roadmap](../roadmap.md). Filed 2026-11-29 from the placeholder in [`design/frontend-design-proposal.md`](./design/frontend-design-proposal.md).

## Status

**Filed, not started.**

## Problem

The entry budget in proposal 5.2 was measured by hand with `gzip -c index-*.js`. After Vite split the entry into `index-*.js`, `app-*.js` and `useApi-*.js` that command measures 21 669 B instead of the real 99 298 B, so the gate silently passes anything.

## Evidence

- `apps/docs/dist/index.html` (scripts and modulepreload), `apps/docs/dist/assets/*.css`.

## Scope

- Add `scripts/measure-entry-budget.mjs`: read `apps/docs/dist/index.html`, gzip every script, modulepreload and stylesheet it references, print JS and CSS totals, and compare with a committed baseline file (default tolerance 512 B).
- Support the first-load rule of proposal 3A.6 v later (request log from DESIGN-002), without building it now.
- Record the baseline (2026-11-29, after DESIGN-A05): 100 040 B JS and 32 751 B CSS, plus the lazy Aurora shell chunks (about 23.7 KB gzip).

## Non-goals

- No visual redesign: that belongs to the DESIGN items.

## Acceptance criteria

Every box must be checkable by running the named command or inspecting the named file.

- [ ] `node scripts/measure-entry-budget.mjs` prints the two totals and exits 1 above baseline + 512 B.
- [ ] A self-test shows it fails when a chunk grows past the tolerance.
- [ ] The command in proposal 5.2 is replaced by this script.
- [ ] Docs gate: `npm run check:docs` and `npm run build --workspace=re-flux-docs` pass.
