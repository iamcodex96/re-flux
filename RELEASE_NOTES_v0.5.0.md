# re;Flux 0.5.0

First stable `0.5` release of `@re-code/flux`. It publishes with the `latest` dist-tag. The API may still change before `1.0.0`.

## Install

```bash
npm install @re-code/flux rxjs
```

RxJS 7.8 or compatible within the declared peer range is required. The package requires Node.js >=22.

## What is new since 0.5.0-beta.0

See the `0.5.0` section of [CHANGELOG.md](./CHANGELOG.md): the performance pass (memory per animation, `flip()` and `animate()` batching, timeline and coordinator allocations), Biome linting, the browser benchmark runner and the extra tests.

## Before publishing

Run `npm ci`, `npx playwright install chromium` and `npm run check:all` on the exact commit that will be tagged `v0.5.0`. Do not tag or publish before that passes.
