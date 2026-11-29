/**
 * DESIGN-002: end-to-end smoke of the production docs build with an accessibility scan.
 *
 *   npm run check:docs-e2e                 build to a temp dir (base "/"), then run every route in both motion modes
 *   node scripts/check-docs-e2e.mjs --dist <dir>   reuse a build made with base "/"
 *   node scripts/check-docs-e2e.mjs --self-test    inject an unlabeled <button> before axe; the run MUST fail
 *
 * Per route and motion mode it checks: the h1 is visible, no console error or page error, axe reports no serious or
 * critical violation (including inside Aurora's open shadow roots), and the requestAnimationFrame counter never saw
 * more than one outstanding callback (one shared clock). It also records the first-load JS and CSS totals of `/`.
 *
 * The RAF counter is an init script that wraps `requestAnimationFrame` before the app loads; the app ships no test
 * hooks. Before anything else it runs `check-single-flux.mjs`.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildDocsApp, launchChromium, serveDirectory } from './lib/browser-bench.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const selfTest = args.includes('--self-test');
const updateKnown = args.includes('--update-known');
const distIndex = args.indexOf('--dist');
const providedDist = distIndex === -1 ? null : path.resolve(args[distIndex + 1] ?? '');

/** Every smoke route: the path after `#`, and a label. */
const ROUTES = [
  ['/', 'home'],
  ['/visuals', 'visual lab'],
  ['/playground/spring', 'playground spring'],
  ['/docs/introduction', 'docs introduction'],
  ['/docs/api-reference', 'docs api reference'],
  ['/benchmarks', 'benchmarks'],
];
const IDLE_ROUTE = '/docs/introduction';
const IDLE_WINDOW_MS = 1000;
const SETTLE_MS = 1500;
const PEAK_WINDOW_MS = 1500;

const SERIOUS = new Set(['serious', 'critical']);

/**
 * Serious or critical axe findings that exist today and are being worked off (a ratchet, not an exemption): the Home
 * route's micro-labels. Keyed by route, then `rule|normalized selector`. A finding that is not listed fails the run,
 * and a listed finding that no longer appears fails it too, so the list can only shrink. Refresh it after a deliberate
 * change with `--update-known`.
 */
const KNOWN_FILE = path.join(root, 'scripts/data/docs-e2e-known-violations.json');
function readKnown() {
  try {
    return JSON.parse(readFileSync(KNOWN_FILE, 'utf8'));
  } catch {
    return {};
  }
}
const known = readKnown();
const seenKeys = new Map(ROUTES.map(([route]) => [route, new Set()]));
const normalizeSelector = (selector) =>
  selector
    .replace(/\[data-v-[a-z0-9]+=""\]/g, '')
    .replace(/:nth-child\(\d+\)/g, '')
    .replace(/\[data-story-index="\d+"\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const axeSource = readFileSync(path.join(root, 'node_modules/axe-core/axe.min.js'), 'utf8');

/** Counts outstanding requestAnimationFrame callbacks and remembers the peak and the last request time. */
const RAF_COUNTER = `(() => {
  const state = { outstanding: 0, peak: 0, lastRequestAt: 0, total: 0 };
  const pending = new Map();
  const nativeRequest = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => {
    state.total += 1;
    state.lastRequestAt = performance.now();
    state.outstanding += 1;
    state.peak = Math.max(state.peak, state.outstanding);
    const id = nativeRequest((time) => {
      if (pending.delete(id)) state.outstanding -= 1;
      callback(time);
    });
    pending.set(id, true);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (pending.delete(id)) state.outstanding -= 1;
    nativeCancel(id);
  };
  Object.defineProperty(window, '__rafState', { value: state });
})();`;

function runSingleFluxCheck() {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/check-single-flux.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `check-single-flux.mjs must pass first.\n${result.stdout}${result.stderr}`);
}

/** Sum of the gzip size of the JS and CSS an HTML file requests directly (scripts, modulepreloads, stylesheets). */
function firstLoadTotals(distDirectory) {
  const html = readFileSync(path.join(distDirectory, 'index.html'), 'utf8');
  let js = 0;
  let css = 0;
  for (const [, href] of html.matchAll(/(?:src|href)="\/([^"]+\.(?:js|css))"/g)) {
    const size = gzipSync(readFileSync(path.join(distDirectory, href))).length;
    if (href.endsWith('.js')) js += size;
    else css += size;
  }
  return { js, css };
}

async function scan(page, label) {
  await page.addScriptTag({ content: axeSource });
  if (selfTest) await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button></button>'));
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(document, { resultTypes: ['violations'] });
    return results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
  });
  return violations.filter((violation) => SERIOUS.has(violation.impact)).map((violation) => ({ ...violation, label }));
}

async function checkRoute(browser, origin, [route, label], reducedMotion) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  await page.addInitScript({ content: RAF_COUNTER });
  try {
    await page.goto(`${origin}/#${route}`, { waitUntil: 'load' });
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForTimeout(SETTLE_MS);
    // Aurora's runtime (Stencil) schedules its own render writes while elements upgrade, so the peak is measured
    // after load has settled: from here on, scenes must share one clock.
    await page.evaluate(() => {
      window.__rafState.peak = window.__rafState.outstanding;
    });
    await page.waitForTimeout(PEAK_WINDOW_MS);
    const raf = await page.evaluate(() => ({ ...window.__rafState, now: performance.now() }));
    if (raf.peak > 1) problems.push(`RAF peak ${raf.peak} outstanding callbacks (one shared clock allows 1)`);
    if (reducedMotion && route === IDLE_ROUTE) {
      await page.waitForTimeout(IDLE_WINDOW_MS);
      const idle = await page.evaluate(() => ({ ...window.__rafState, now: performance.now() }));
      if (idle.outstanding !== 0) problems.push(`clock not idle: ${idle.outstanding} outstanding callbacks`);
      if (idle.now - idle.lastRequestAt < IDLE_WINDOW_MS)
        problems.push('clock not idle: a frame was requested in the last second');
    }
    const allowed = new Set(known[route] ?? []);
    const fresh = new Map();
    for (const violation of await scan(page, label)) {
      for (const node of violation.nodes) {
        const key = `${violation.id}|${normalizeSelector(node)}`;
        seenKeys.get(route).add(key);
        if (!allowed.has(key) && !updateKnown) fresh.set(key, violation.impact);
      }
    }
    for (const [key, impact] of fresh) problems.push(`axe ${impact} ${key.replace('|', ': ')}`);
    return { label, mode: reducedMotion ? 'reduced' : 'motion', peak: raf.peak, problems };
  } finally {
    await context.close();
  }
}

/** DESIGN-001: the hero telemetry stage shows real coordinator values, pauses, respects reduced motion, and the scroll cue keeps the hash. */
async function checkHomeScenarios(browser, origin) {
  const problems = [];
  const open = async (reducedMotion) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.locator('.telemetry-stage').waitFor({ state: 'visible' });
    return { context, page };
  };
  const frameValue = (page) => page.locator('[data-telemetry-frame]').innerText();

  const live = await open(false);
  try {
    await live.page.waitForTimeout(2500);
    const value = await frameValue(live.page);
    if (!/^\d+(\.\d)? ms$/.test(value)) problems.push(`stage frame value is "${value}", expected a number of ms`);

    const button = live.page.locator('.telemetry-stage__pause');
    if (!/^Pause/.test(await button.innerText())) problems.push('pause button should start as "Pause telemetry"');
    await button.click();
    if (!/^Play/.test(await button.innerText())) problems.push('pause button should become "Play telemetry"');
    const frozen = await frameValue(live.page);
    await live.page.waitForTimeout(1200);
    if ((await frameValue(live.page)) !== frozen) problems.push('frame value changed while paused');

    await live.page.locator('.home-hero__scroll').click();
    await live.page.waitForTimeout(1200);
    const after = await live.page.evaluate(() => {
      const story = document.querySelector('#home-story').getBoundingClientRect();
      return { hash: location.hash, top: story.top, height: window.innerHeight };
    });
    if (after.hash !== '#/') problems.push(`scroll cue changed the hash to ${after.hash}`);
    if (after.top > after.height * 0.6) problems.push('scroll cue did not bring #home-story into view');
  } finally {
    await live.context.close();
  }

  const reduced = await open(true);
  try {
    await reduced.page.waitForTimeout(1500);
    const value = await frameValue(reduced.page);
    if (value !== 'Reduced motion')
      problems.push(`reduced motion stage shows "${value}", expected the Reduced motion label`);
    const before = await reduced.page
      .locator('.telemetry-stage__traces .telemetry-stage__trace--delta')
      .getAttribute('d');
    await reduced.page.waitForTimeout(1000);
    const later = await reduced.page
      .locator('.telemetry-stage__traces .telemetry-stage__trace--delta')
      .getAttribute('d');
    if (before !== later) problems.push('sparkline updated under reduced motion');
  } finally {
    await reduced.context.close();
  }
  return problems;
}

/** DESIGN-003: the header "Pause motion" switch stops every scene and instrument, and survives a reload. */
async function checkPauseMotion(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.addInitScript({ content: RAF_COUNTER });
  const quietFor = async (ms) => {
    await page.waitForTimeout(ms);
    return page.evaluate(
      (window_ms) => ({ ...window.__rafState, since: performance.now() - window.__rafState.lastRequestAt, window_ms }),
      ms,
    );
  };
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.locator('.telemetry-stage').waitFor({ state: 'visible' });
    await page.waitForTimeout(2500);
    const before = await page.evaluate(() => window.__rafState.total);
    const toggle = page.getByRole('button', { name: 'Pause motion' });
    await toggle.waitFor({ state: 'visible' });
    if ((await toggle.getAttribute('aria-pressed')) !== 'false') problems.push('Pause motion should start unpressed');
    const live = await page.evaluate((total) => window.__rafState.total - total, before);
    await toggle.click();
    await page.waitForTimeout(500);
    const pressed = await page.locator('.site-motion-switch au-button').getAttribute('aria-pressed');
    if (pressed !== 'true') problems.push(`Pause motion should be pressed after the click, aria-pressed is ${pressed}`);
    const mark = await page.evaluate(() => window.__rafState.total);
    const quiet = await quietFor(1000);
    if (quiet.total - mark > 1)
      problems.push(`${quiet.total - mark} frames were requested in the second after Pause motion`);
    if (quiet.outstanding !== 0) problems.push(`${quiet.outstanding} callbacks still outstanding after Pause motion`);
    void live;

    await page.reload({ waitUntil: 'load' });
    await page.locator('.telemetry-stage').waitFor({ state: 'visible' });
    await page.waitForTimeout(1500);
    const reloaded = await page.locator('.site-motion-switch au-button').getAttribute('aria-pressed');
    if (reloaded !== 'true') problems.push('Pause motion should still be pressed after a reload');
    const afterReload = await page.evaluate(() => window.__rafState.total);
    const stillQuiet = await quietFor(1000);
    if (stillQuiet.total - afterReload > 1) problems.push('a scene ran after a reload with motion paused');
  } finally {
    await context.close();
  }
  return problems;
}

/** DESIGN-011: the hero render ladder: one renderer from tier 1 up, the poster under "Static", bounded agents when throttled. */
async function checkHeroLadder(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const tier = Number(await page.locator('.hero-scene').getAttribute('data-tier'));
    if (!(tier >= 1)) problems.push(`the hero tier is ${tier} after 2 s with motion allowed, expected at least 1`);
    const renderers = await page.evaluate(
      () => document.querySelectorAll('.hero-scene canvas, .hero-scene .hero-tier-1').length,
    );
    if (renderers !== 1) problems.push(`${renderers} hero renderers are active, expected exactly one`);

    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.waitForTimeout(5000);
    const agents = Number(await page.locator('.hero-scene').getAttribute('data-agents'));
    if (agents > 300) problems.push(`${agents} hero agents under x6 CPU throttling, expected at most 300`);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  } finally {
    await context.close();
  }

  const still = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  await still.addInitScript(() => localStorage.setItem('re-flux-quality', 'static'));
  const stillPage = await still.newPage();
  try {
    await stillPage.goto(`${origin}/#/`, { waitUntil: 'load' });
    await stillPage.waitForTimeout(2500);
    const tier = Number(await stillPage.locator('.hero-scene').getAttribute('data-tier'));
    if (tier !== 0) problems.push(`the hero tier is ${tier} under "Static", expected the poster (0)`);
    const bitmaps = await stillPage.evaluate(
      () =>
        [...document.querySelectorAll('.home-hero canvas')].filter((canvas) => canvas.width > 0 && canvas.height > 0)
          .length,
    );
    if (bitmaps > 0) problems.push(`${bitmaps} hero canvas bitmap(s) exist under "Static"`);
    const poster = await stillPage.locator('.hero-scene__poster').count();
    if (poster !== 1) problems.push('the poster is missing under "Static"');
  } finally {
    await still.close();
  }
  return problems;
}

/** DESIGN-010: the Motion Design Lab: linear() export, keyboard-operable pad and bezier handles, static previews. */
async function checkMotionLab(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/playground/easings`, { waitUntil: 'load' });
    await page.locator('au-tab[value="curve"][selected], au-tab[value="curve"]').first().waitFor({ state: 'visible' });
    await page.waitForTimeout(800);

    const handle = page.locator('.motion-lab__handle').first();
    const exported = async () => (await page.locator('[data-export="bezier"]').textContent()) ?? '';
    const x1 = async () => Number(/cubicBezier\(([-\d.]+),/.exec(await exported())?.[1]);
    const beforeX = await x1();
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    const afterX = await x1();
    if (Math.abs(afterX - beforeX - 0.01) > 0.0001)
      problems.push(`x1 moved from ${beforeX} to ${afterX}, expected +0.01`);

    await page.locator('au-tab[value="spring"]').click();
    await page.locator('[data-export="linear"]').waitFor({ state: 'visible' });
    const linear = (await page.locator('[data-export="linear"]').textContent()) ?? '';
    const supported = await page.evaluate((value) => CSS.supports('transition-timing-function', value), linear);
    if (!supported) problems.push('the exported linear() easing does not parse');
    const stops = linear.slice('linear('.length, -1).split(', ');
    if (stops.length > 40 || stops.at(-1) !== '1')
      problems.push(`linear() has ${stops.length} stops ending at ${stops.at(-1)}`);

    const ratioBefore = await page.locator('[data-spring-ratio]').textContent();
    const puckBefore = await page.locator('.motion-lab__puck').getAttribute('cx');
    await page.locator('input[type="range"][min="60"]').focus();
    for (let index = 0; index < 20; index += 1) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(150);
    const ratioAfter = await page.locator('[data-spring-ratio]').textContent();
    const puckAfter = await page.locator('.motion-lab__puck').getAttribute('cx');
    if (ratioBefore === ratioAfter) problems.push('the damping ratio text did not update with the stiffness range');
    if (puckBefore === puckAfter) problems.push('the puck did not move with the stiffness range');
  } finally {
    await context.close();
  }

  const quiet = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const quietPage = await quiet.newPage();
  await quietPage.addInitScript({ content: RAF_COUNTER });
  try {
    await quietPage.goto(`${origin}/#/playground/easings`, { waitUntil: 'load' });
    await quietPage.waitForTimeout(1500);
    const before = await quietPage.evaluate(() => window.__rafState.total);
    await quietPage.locator('au-tab-panel:visible au-button').first().click();
    await quietPage.waitForTimeout(700);
    const frames = await quietPage.evaluate((total) => window.__rafState.total - total, before);
    if (frames > 1) problems.push(`${frames} frames were requested by the lab previews under reduced motion`);
    const ghost = await quietPage.locator('.motion-lab__dot--ghost').count();
    const note = await quietPage.locator('.motion-lab__note').count();
    if (ghost < 1 || note < 1) problems.push('reduced motion should show the static start and end poses with a note');
  } finally {
    await quiet.close();
  }
  return problems;
}

/** DESIGN-009: the spring snippet's numbers are spinbuttons that retarget the live spring, and Copy keeps the values. */
async function checkScrubbableCode(browser, origin) {
  const problems = [];
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'no-preference',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 1));
    const stiffness = page.getByRole('spinbutton', { name: 'stiffness' }).first();
    await stiffness.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const before = Number(await stiffness.getAttribute('aria-valuenow'));
    await stiffness.focus();
    const leftBefore = await page.evaluate(() =>
      Number.parseFloat(document.querySelector('[data-motion-target]').style.left),
    );
    for (let index = 0; index < 10; index += 1) await page.keyboard.press('Shift+ArrowUp');
    const after = Number(await stiffness.getAttribute('aria-valuenow'));
    if (after - before !== 100) problems.push(`stiffness moved by ${after - before}, expected 100`);
    const leftAfter = await page.evaluate(() =>
      Number.parseFloat(document.querySelector('[data-motion-target]').style.left),
    );
    if (Math.abs(leftAfter - leftBefore) > 40)
      problems.push(`the preview jumped from ${leftBefore}% to ${leftAfter}% on a retarget`);
    const target = await page.locator('.landing-code-motion__stage-label--left b').textContent();
    if (!/^\d\.\d\d$/.test(target?.trim() ?? '')) problems.push(`the target readout reads "${target}"`);

    await page.locator('.landing-code-motion__code .copy-button au-button').click();
    await page.waitForTimeout(300);
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    if (!clipboard.includes(`stiffness: ${after}`))
      problems.push('the copied snippet does not contain the scrubbed stiffness');
    if (clipboard.includes('{{')) problems.push('the copied snippet still contains template placeholders');
  } finally {
    await context.close();
  }
  return problems;
}

/** DESIGN-006: the Telemetry Dock lists live sources, closes on Escape, reads Idle when paused, and fits at 320px. */
async function checkTelemetryDock(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.addInitScript({ content: RAF_COUNTER });
  try {
    await page.goto(`${origin}/#/visuals`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const toggle = page.locator('[data-telemetry-toggle]');
    await toggle.click();
    await page.locator('[data-telemetry-sources]').waitFor({ state: 'visible' });
    const primitives = await page.locator('[data-telemetry-sources] code').allTextContents();
    if (!primitives.includes('RetargetableMotion'))
      problems.push(`dock sources do not include RetargetableMotion (${JSON.stringify(primitives)})`);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const visible = await page.locator('[data-telemetry-sources]').isVisible();
    if (visible) problems.push('Escape did not close the dock');
    const focused = await page.evaluate(() => document.activeElement?.closest('.telemetry-dock-toggle') !== null);
    if (!focused) problems.push('focus did not return to the dock toggle');

    await toggle.click();
    await page.locator('[data-telemetry-sources]').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Pause motion' }).click();
    await page.waitForTimeout(1200);
    const clock = (await page.locator('[data-telemetry-clock]').textContent())?.trim();
    if (clock !== 'Idle') problems.push(`the dock clock reads "${clock}" with every scene paused, expected Idle`);
    const mark = await page.evaluate(() => window.__rafState.total);
    await page.waitForTimeout(1000);
    const frames = await page.evaluate((total) => window.__rafState.total - total, mark);
    if (frames > 1) problems.push(`${frames} frames were requested in a second with the dock open and motion paused`);
  } finally {
    await context.close();
  }

  const narrow = await browser.newContext({ viewport: { width: 320, height: 700 }, reducedMotion: 'no-preference' });
  const narrowPage = await narrow.newPage();
  try {
    await narrowPage.goto(`${origin}/#/visuals`, { waitUntil: 'load' });
    await narrowPage.waitForTimeout(1000);
    await narrowPage.locator('[data-telemetry-toggle]').click();
    await narrowPage.locator('[data-telemetry-sources]').waitFor({ state: 'visible' });
    const overflow = await narrowPage.evaluate(() => document.documentElement.scrollWidth - 320);
    if (overflow > 0) problems.push(`the open dock overflows the page by ${overflow}px at 320px`);
  } finally {
    await narrow.close();
  }
  return problems;
}

/** DESIGN-014: View Transitions are feature-detected and skipped for reduced motion; the brand ring morphs; focus is unchanged. */
async function checkRouteTransitions(browser, origin) {
  const problems = [];
  const SPY = `window.__vt = 0; const original = document.startViewTransition; if (original) document.startViewTransition = function (...args) { window.__vt += 1; return original.apply(this, args); };`;
  const NO_VT = 'delete Document.prototype.startViewTransition; document.startViewTransition = undefined;';
  const cases = [
    { name: 'reduced motion', reducedMotion: 'reduce', script: SPY },
    { name: 'motion', reducedMotion: 'no-preference', script: SPY },
    { name: 'no View Transitions', reducedMotion: 'no-preference', script: NO_VT },
  ];
  for (const testCase of cases) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: testCase.reducedMotion,
    });
    const page = await context.newPage();
    await page.addInitScript({ content: testCase.script });
    try {
      await page.goto(`${origin}/#/`, { waitUntil: 'load' });
      await page.waitForTimeout(2600);
      const before = await page.locator('[data-brand-morph]').getAttribute('d');
      await page.locator('.site-navigation__link', { hasText: 'Documentation' }).click();
      await page.waitForFunction(() => location.hash.startsWith('#/docs'), null, { timeout: 8000 });
      await page.waitForTimeout(1000);
      const calls = await page.evaluate(() => window.__vt ?? 0);
      const focused = await page.evaluate(() => document.activeElement?.id);
      const after = await page.locator('[data-brand-morph]').getAttribute('d');
      if (focused !== 'main-content')
        problems.push(`${testCase.name}: focus is on "${focused}", expected #main-content`);
      if (testCase.name === 'reduced motion' && calls !== 0)
        problems.push(`reduced motion called startViewTransition ${calls} time(s)`);
      if (testCase.name === 'reduced motion' && after !== before)
        problems.push('reduced motion morphed the brand mark');
      if (testCase.name === 'motion' && calls < 1)
        problems.push('startViewTransition was not called with motion allowed');
      if (testCase.name !== 'reduced motion' && after === before)
        problems.push(`${testCase.name}: the brand mark did not morph`);
    } finally {
      await context.close();
    }
  }
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/visuals`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const visible = () => page.locator('.lab-modules__grid > *:visible').count();
    const all = await visible();
    await page.locator('.lab-explorer__filter').nth(1).click();
    await page.waitForTimeout(700);
    const filtered = await visible();
    if (!(filtered > 0 && filtered < all)) problems.push(`the Visual Lab filter shows ${filtered} of ${all} cards`);
    await page.locator('.lab-explorer__filter').first().click();
    await page.waitForTimeout(700);
    if ((await visible()) !== all) problems.push('the "All" filter did not restore every card');
    const leftover = await page.evaluate(
      () =>
        [...document.querySelectorAll('.lab-modules__grid > *')].filter(
          (card) => card.style.transform && card.style.transform !== 'none',
        ).length,
    );
    if (leftover > 0) problems.push(`${leftover} card(s) kept an inline transform after the FLIP`);
  } finally {
    await context.close();
  }
  return problems;
}

/** DESIGN-013: the command palette opens from the keyboard anywhere, ranks the API first, and runs actions. */
async function checkCommandPalette(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/docs/introduction`, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    await page.locator('#main-content').focus();
    await page.keyboard.press('Control+k');
    const combobox = page.getByRole('combobox');
    await combobox.waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(300);
    if (!(await combobox.evaluate((node) => node === document.activeElement)))
      problems.push('the combobox is not focused on open');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    if (await combobox.isVisible()) problems.push('Escape did not close the palette');
    const restored = await page.evaluate(() => document.activeElement?.id);
    if (restored !== 'main-content') problems.push(`focus returned to "${restored}", expected #main-content`);

    await page.keyboard.press('Meta+k');
    await combobox.waitFor({ state: 'visible' });
    await combobox.fill('retarget');
    await page.waitForTimeout(200);
    const first = (await page.getByRole('option').first().locator('.command-palette__title').textContent())?.trim();
    if (first !== 'RetargetableMotion')
      problems.push(`the first result for "retarget" is "${first}", expected RetargetableMotion`);
    const status = (
      await page
        .locator('[role="status"]')
        .filter({ hasText: /result/ })
        .first()
        .textContent()
    )?.trim();
    if (!/^\d+ results?$/.test(status ?? '')) problems.push(`the count region reads "${status}"`);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash.startsWith('#/docs/api-reference'), null, { timeout: 8000 });
    await page.waitForTimeout(600);
    const filtered = await page.locator('.docs-api-reference input').first().inputValue();
    if (filtered !== 'RetargetableMotion') problems.push(`the API reference was preselected with "${filtered}"`);
    if (page.url().includes('RetargetableMotion')) problems.push('the preselected entry leaked into the URL');

    await page.keyboard.press('Control+k');
    await combobox.waitFor({ state: 'visible' });
    await combobox.fill('pause all');
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const pressed = await page.locator('.site-motion-switch au-button').getAttribute('aria-pressed');
    if (pressed !== 'true') problems.push(`the header switch is aria-pressed="${pressed}" after "Pause all motion"`);

    const filter = page.locator('.docs-api-reference input').first();
    await filter.focus();
    await page.keyboard.press('/');
    await page.waitForTimeout(400);
    if (await combobox.isVisible()) problems.push('"/" opened the palette while a text input was focused');
    await page.locator('#main-content').focus();
    await page.keyboard.press('/');
    await combobox
      .waitFor({ state: 'visible', timeout: 4000 })
      .catch(() => problems.push('"/" did not open the palette outside inputs'));
  } finally {
    await context.close();
  }
  return problems;
}

/** DESIGN-008: the page is the timeline: rail progress follows scroll, chapters are reachable without hashes, posters replace pinning. */
async function checkHomeStory(browser, origin) {
  const problems = [];
  const runwaySelector = '.home-story-runway';
  const open = async (viewport, reducedMotion) => {
    const context = await browser.newContext({ viewport, reducedMotion });
    const page = await context.newPage();
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    await page.locator(runwaySelector).waitFor({ state: 'attached' });
    return { context, page };
  };

  let session = await open({ width: 1280, height: 800 }, 'no-preference');
  try {
    const { page } = session;
    const sections = await page.evaluate(() => document.querySelectorAll('.home-page > section').length);
    if (sections > 5) problems.push(`Home renders ${sections} top-level sections, at most 5 expected`);
    await page.evaluate(() => {
      const runway = document.querySelector('.home-story-runway');
      const top = runway.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top - 1);
      window.scrollTo(0, top + (runway.offsetHeight - window.innerHeight) * 0.5);
    });
    await page.waitForTimeout(1200);
    const value = await page.locator('.chapter-rail__progress').evaluate((element) => element.value);
    if (value < 45 || value > 55) problems.push(`rail progress is ${value}% at 50% of the runway`);
    const current = await page
      .locator('.chapter-rail au-button[aria-current="step"]')
      .evaluateAll((nodes) =>
        nodes.map((node) =>
          node.closest('li')?.previousElementSibling ? [...node.closest('ol').children].indexOf(node.closest('li')) : 0,
        ),
      );
    if (!current.some((index) => index === 1 || index === 2))
      problems.push(`chapter 02 or 03 should be current at 50%, got ${JSON.stringify(current)}`);
    const hashBefore = await page.evaluate(() => location.hash);
    await page.locator('.chapter-rail li:nth-child(4) au-button').click();
    await page.waitForTimeout(1800);
    const hashAfter = await page.evaluate(() => location.hash);
    if (hashAfter !== hashBefore)
      problems.push(`activating a chapter changed the hash (${hashBefore} to ${hashAfter})`);
    const inView = await page.evaluate(() => {
      const heading = document.querySelectorAll('.home-story-step h3')[3];
      const box = heading.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= window.innerHeight;
    });
    if (!inView) problems.push("chapter 04's heading is not in the viewport after activating it");
  } finally {
    await session.context.close();
  }

  session = await open({ width: 1280, height: 800 }, 'reduce');
  try {
    const { page } = session;
    const sticky = await page.evaluate(
      () =>
        [...document.querySelectorAll('.home-story-runway *')].filter(
          (node) => getComputedStyle(node).position === 'sticky',
        ).length,
    );
    if (sticky > 0) problems.push(`${sticky} runway element(s) are sticky under reduced motion`);
    const posters = await page.evaluate(
      () =>
        [...document.querySelectorAll('.home-story-step__poster')].filter(
          (node) => getComputedStyle(node).display !== 'none',
        ).length,
    );
    if (posters !== 4) problems.push(`expected 4 visible chapter posters under reduced motion, found ${posters}`);
  } finally {
    await session.context.close();
  }

  session = await open({ width: 375, height: 800 }, 'no-preference');
  try {
    const { page } = session;
    const posters = await page.evaluate(
      () =>
        [...document.querySelectorAll('.home-story-step__poster')].filter(
          (node) => getComputedStyle(node).display !== 'none',
        ).length,
    );
    if (posters !== 4) problems.push(`expected 4 inline chapter stages at 375px, found ${posters}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) problems.push(`Home overflows horizontally by ${overflow}px at 375px`);
  } finally {
    await session.context.close();
  }
  return problems;
}

/** DESIGN-007: the workbench starts in the first viewport, the switcher steps without wrapping, and the disclosure is keyboard reachable. */
async function checkPlaygroundSwitcher(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/#/playground/spring`, { waitUntil: 'load' });
    await page.locator('.playground-workspace').waitFor({ state: 'visible' });
    const top = await page.evaluate(() => document.querySelector('.playground-workspace').getBoundingClientRect().top);
    const height = await page.evaluate(() => window.innerHeight);
    if (!(top < height))
      problems.push(`the workbench starts at ${Math.round(top)}px, below the first viewport (${height}px)`);

    await page.getByRole('link', { name: /^Next module/ }).click();
    await page.waitForFunction(() => location.hash === '#/playground/frames');
    await page.goto(`${origin}/#/playground/api`, { waitUntil: 'load' });
    await page.locator('.playground-switcher').waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => document.querySelector('.playground-switcher__position strong')?.textContent === '12',
    );
    const nextLinks = await page.getByRole('link', { name: /^Next module/ }).count();
    const nextDisabled = await page.locator('.playground-switcher__step.is-disabled').count();
    if (nextLinks !== 0 || nextDisabled !== 1) problems.push('"next" must be disabled on the last module (no wrap)');

    const summary = page.locator('.playground-switcher__menu > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    const open = await page.locator('.playground-switcher__menu').evaluate((element) => element.open);
    if (!open) problems.push('the module disclosure did not open from the keyboard');
    const links = page.locator('.playground-switcher__panel a.playground-module-link');
    if ((await links.count()) !== 12)
      problems.push(`expected 12 module links in the disclosure, found ${await links.count()}`);
    const current = await page.locator('.playground-switcher__panel a[aria-current="page"]').count();
    if (current !== 1) problems.push(`expected one aria-current link in the disclosure, found ${current}`);
    const reachable = await page.evaluate(() => {
      const panel = document.querySelector('.playground-switcher__panel');
      return [...panel.querySelectorAll('a')].every((a) => a.tabIndex >= 0);
    });
    if (!reachable) problems.push('a module link in the disclosure is not focusable');
    await page.keyboard.press('Escape');
    const closed = await page.locator('.playground-switcher__menu').evaluate((element) => !element.open);
    if (!closed) problems.push('Escape did not close the module disclosure');
  } finally {
    await context.close();
  }
  return problems;
}

/** DESIGN-005: the quality governor lowers detail under CPU throttling, announces it, and "Still image" sticks. */
async function checkQuality(browser, origin) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  const chip = () => page.locator('[data-quality-chip]').first();
  const tierOf = async () => {
    const match = /(\d)\/3/.exec(await chip().innerText());
    return match ? Number(match[1]) : 0;
  };
  try {
    await page.goto(`${origin}/#/visuals`, { waitUntil: 'load' });
    await chip().waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForTimeout(3000);
    const before = await tierOf();
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.waitForTimeout(9000);
    const after = await tierOf();
    await session.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    if (before > 1 && !(after < before))
      problems.push(`tier did not drop under 6x CPU throttling (before ${before}, after ${after})`);
    const status = await page.locator('.quality-chip__status').first().innerText();
    if (before > 1 && after < before && !/quality reduced/i.test(status))
      problems.push(`no polite message after the drop, status is "${status}"`);

    await chip().click();
    await page.getByRole('radio', { name: 'Still image' }).click();
    await page.waitForTimeout(800);
    if (!/static/i.test(await chip().innerText())) problems.push('chip should read static after choosing Still image');
    if ((await page.locator('.lab-feature-stage.is-static').count()) === 0)
      problems.push('the featured stage should show its static state');
    await page.reload({ waitUntil: 'load' });
    await chip().waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForTimeout(1500);
    if (!/static/i.test(await chip().innerText())) problems.push('Still image should persist across a reload');
  } finally {
    await context.close();
  }
  return problems;
}

runSingleFluxCheck();
const built = providedDist ? null : await buildDocsApp();
const distDirectory = providedDist ?? built.directory;
const server = await serveDirectory(distDirectory);
let browser;
const failures = [];
try {
  browser = await launchChromium();
  for (const reducedMotion of [false, true]) {
    for (const entry of ROUTES) {
      let outcome = await checkRoute(browser, server.origin, entry, reducedMotion);
      if (outcome.problems.length > 0 && !selfTest)
        outcome = await checkRoute(browser, server.origin, entry, reducedMotion); // retry once
      const status = outcome.problems.length === 0 ? '✓' : '✗';
      process.stdout.write(
        `${status} ${outcome.label.padEnd(20)} ${outcome.mode.padEnd(7)} RAF peak ${outcome.peak}\n`,
      );
      for (const problem of outcome.problems) {
        process.stdout.write(`    ${problem}\n`);
        failures.push(`${outcome.label} (${outcome.mode}): ${problem}`);
      }
    }
  }
  if (!selfTest && !updateKnown) {
    const homeProblems = await checkHomeScenarios(browser, server.origin);
    process.stdout.write(`${homeProblems.length === 0 ? '✓' : '✗'} home telemetry stage, pause and scroll cue\n`);
    for (const problem of homeProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`home scenarios: ${problem}`);
    }
  }
  if (!selfTest && !updateKnown) {
    const pauseProblems = await checkPauseMotion(browser, server.origin);
    process.stdout.write(`${pauseProblems.length === 0 ? '✓' : '✗'} pause motion stops scenes and survives a reload\n`);
    for (const problem of pauseProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`pause motion: ${problem}`);
    }
    for (const href of readFileSync(path.join(distDirectory, 'index.html'), 'utf8').matchAll(
      /(?:src|href)="\/([^"]+\.js)"/g,
    )) {
      if (readFileSync(path.join(distDirectory, href[1]), 'utf8').includes('object unsubscribed')) {
        failures.push(`rxjs entered the entry bundle (${href[1]}) through the motion switch`);
      }
    }
  }
  if (!selfTest && !updateKnown) {
    const heroProblems = await checkHeroLadder(browser, server.origin);
    process.stdout.write(`${heroProblems.length === 0 ? '✓' : '✗'} hero render ladder\n`);
    for (const problem of heroProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`hero ladder: ${problem}`);
    }
    const assetFiles = readdirSync(path.join(distDirectory, 'assets'));
    const tierChunks = assetFiles.filter((file) => /^HeroTier[12]-.*\.js$/.test(file));
    const tierSize = tierChunks.reduce(
      (sum, file) => sum + gzipSync(readFileSync(path.join(distDirectory, 'assets', file))).length,
      0,
    );
    process.stdout.write(`hero tier chunks (${tierChunks.length}): ${tierSize} B gzip\n`);
    if (tierChunks.length !== 2 || tierSize > 6144)
      failures.push(
        `the hero tier 1-2 chunks are ${tierSize} B gzip in ${tierChunks.length} file(s), expected 2 files within 6 KB`,
      );
    const homeChunk = assetFiles.find((file) => /^Home-.*\.js$/.test(file));
    if (homeChunk) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', homeChunk))).length;
      process.stdout.write(`home chunk ${homeChunk}: ${size} B gzip\n`);
      if (size > 10859 + 1024)
        failures.push(`the Home chunk is ${size} B gzip, more than 1 KB over the 10859 B baseline`);
    }
  }
  if (!selfTest && !updateKnown) {
    const labProblems = await checkMotionLab(browser, server.origin);
    process.stdout.write(`${labProblems.length === 0 ? '✓' : '✗'} motion design lab\n`);
    for (const problem of labProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`motion lab: ${problem}`);
    }
    const labChunks = readdirSync(path.join(distDirectory, 'assets')).filter((file) =>
      /^EasingsPlayground-.*\.js$/.test(file),
    );
    if (labChunks.length !== 1) failures.push(`expected one EasingsPlayground chunk, found ${labChunks.length}`);
    for (const chunk of labChunks) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', chunk))).length;
      process.stdout.write(`motion lab chunk ${chunk}: ${size} B gzip\n`);
      if (size > 10240) failures.push(`the lab route chunk is ${size} B gzip, over the 10 KB budget`);
    }
  }
  if (!selfTest && !updateKnown) {
    const scrubProblems = await checkScrubbableCode(browser, server.origin);
    process.stdout.write(`${scrubProblems.length === 0 ? '✓' : '✗'} scrubbable code blocks\n`);
    for (const problem of scrubProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`scrubbable code: ${problem}`);
    }
  }
  if (!selfTest && !updateKnown) {
    const codeChunks = readdirSync(path.join(distDirectory, 'assets')).filter((file) =>
      /^CodeBlock-.*\.js$/.test(file),
    );
    if (codeChunks.length !== 1) failures.push(`expected one CodeBlock chunk, found ${codeChunks.length}`);
    for (const chunk of codeChunks) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', chunk))).length;
      process.stdout.write(`code block chunk ${chunk}: ${size} B gzip\n`);
      if (size > 5120) failures.push(`the CodeBlock chunk is ${size} B gzip, over the 5 KB budget`);
    }
  }
  if (!selfTest && !updateKnown) {
    const dockProblems = await checkTelemetryDock(browser, server.origin);
    process.stdout.write(`${dockProblems.length === 0 ? '✓' : '✗'} telemetry dock\n`);
    for (const problem of dockProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`telemetry dock: ${problem}`);
    }
    const assets = readdirSync(path.join(distDirectory, 'assets'));
    const dockChunks = assets.filter((file) => /^TelemetryDock-.*\.js$/.test(file));
    if (dockChunks.length !== 1) failures.push(`expected one TelemetryDock chunk, found ${dockChunks.length}`);
    for (const chunk of dockChunks) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', chunk))).length;
      process.stdout.write(`telemetry dock chunk ${chunk}: ${size} B gzip\n`);
      if (size > 8192) failures.push(`the dock chunk is ${size} B gzip, over the 8 KB budget`);
      if (readFileSync(path.join(distDirectory, 'index.html'), 'utf8').includes(chunk))
        failures.push('the dock chunk is referenced from index.html');
    }
  }
  if (!selfTest && !updateKnown) {
    const transitionProblems = await checkRouteTransitions(browser, server.origin);
    process.stdout.write(
      `${transitionProblems.length === 0 ? '✓' : '✗'} route transitions, brand morph and filter FLIP\n`,
    );
    for (const problem of transitionProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`route transitions: ${problem}`);
    }
    const transitionChunks = readdirSync(path.join(distDirectory, 'assets')).filter((file) =>
      /^routeTransitions-.*\.js$/.test(file),
    );
    if (transitionChunks.length !== 1)
      failures.push(`expected one routeTransitions chunk, found ${transitionChunks.length}`);
    for (const chunk of transitionChunks) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', chunk))).length;
      process.stdout.write(`route transitions chunk ${chunk}: ${size} B gzip\n`);
      if (size > 3072) failures.push(`the route transitions chunk is ${size} B gzip, over the 3 KB budget`);
      if (readFileSync(path.join(distDirectory, 'index.html'), 'utf8').includes(chunk))
        failures.push(`${chunk} is referenced from index.html`);
    }
  }
  if (!selfTest && !updateKnown) {
    const paletteProblems = await checkCommandPalette(browser, server.origin);
    process.stdout.write(`${paletteProblems.length === 0 ? '✓' : '✗'} command palette\n`);
    for (const problem of paletteProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`command palette: ${problem}`);
    }
    const paletteAssets = readdirSync(path.join(distDirectory, 'assets'));
    const uiChunks = paletteAssets.filter((file) => /^CommandPalette-.*\.js$/.test(file));
    const indexChunks = paletteAssets.filter((file) => /^search-index-.*\.js$/.test(file));
    if (uiChunks.length !== 1) failures.push(`expected one CommandPalette chunk, found ${uiChunks.length}`);
    if (indexChunks.length !== 1) failures.push(`expected one search-index chunk, found ${indexChunks.length}`);
    const html = readFileSync(path.join(distDirectory, 'index.html'), 'utf8');
    for (const [chunk, limit] of [...uiChunks.map((c) => [c, 6144]), ...indexChunks.map((c) => [c, 15360])]) {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', chunk))).length;
      process.stdout.write(`palette chunk ${chunk}: ${size} B gzip\n`);
      if (size > limit) failures.push(`the palette chunk ${chunk} is ${size} B gzip, over ${limit} B`);
      if (html.includes(chunk)) failures.push(`${chunk} is referenced from index.html`);
    }
  }
  if (!selfTest && !updateKnown) {
    const storyProblems = await checkHomeStory(browser, server.origin);
    process.stdout.write(`${storyProblems.length === 0 ? '✓' : '✗'} home story timeline, chapter rail and posters\n`);
    for (const problem of storyProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`home story: ${problem}`);
    }
  }
  if (!selfTest && !updateKnown) {
    const switcherProblems = await checkPlaygroundSwitcher(browser, server.origin);
    process.stdout.write(
      `${switcherProblems.length === 0 ? '✓' : '✗'} playground module switcher and workbench-first layout\n`,
    );
    for (const problem of switcherProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`playground switcher: ${problem}`);
    }
  }
  if (!selfTest && !updateKnown) {
    const qualityProblems = await checkQuality(browser, server.origin);
    process.stdout.write(
      `${qualityProblems.length === 0 ? '✓' : '✗'} quality governor drops under throttling and Still image persists\n`,
    );
    for (const problem of qualityProblems) {
      process.stdout.write(`    ${problem}\n`);
      failures.push(`quality: ${problem}`);
    }
    const dist = readdirSync(path.join(distDirectory, 'assets')).filter(
      (file) => /governor/i.test(file) && file.endsWith('.js'),
    );
    if (dist.length !== 1) failures.push(`expected exactly one governor chunk, found ${dist.length}`);
    else {
      const size = gzipSync(readFileSync(path.join(distDirectory, 'assets', dist[0]))).length;
      process.stdout.write(`governor chunk ${dist[0]}: ${size} B gzip\n`);
      if (size > 1500) failures.push(`the governor chunk is ${size} B gzip, over the 1500 B budget`);
    }
    for (const href of readFileSync(path.join(distDirectory, 'index.html'), 'utf8').matchAll(
      /(?:src|href)="\/([^"]+\.js)"/g,
    )) {
      if (readFileSync(path.join(distDirectory, href[1]), 'utf8').includes('"locked"'))
        failures.push(`the governor leaked into the entry (${href[1]})`);
    }
  }
  if (updateKnown) {
    const next = {};
    for (const [route, keys] of seenKeys) if (keys.size > 0) next[route] = [...keys].sort();
    mkdirSync(path.dirname(KNOWN_FILE), { recursive: true });
    writeFileSync(KNOWN_FILE, `${JSON.stringify(next, null, 2)}\n`);
    process.stdout.write(`known violations written to ${path.relative(root, KNOWN_FILE)}\n`);
  } else if (!selfTest) {
    for (const [route, keys] of Object.entries(known)) {
      const fixed = keys.filter((key) => !seenKeys.get(route)?.has(key));
      if (fixed.length > 0)
        failures.push(`${route}: ${fixed.length} known violation(s) no longer appear; remove them with --update-known`);
    }
  }
  const totals = firstLoadTotals(distDirectory);
  process.stdout.write(`first load of / (entry, gzip): JS ${totals.js} B, CSS ${totals.css} B\n`);
} finally {
  await browser?.close();
  await server.close();
  await built?.dispose();
}

if (failures.length > 0) {
  process.stderr.write(
    `\n${failures.length} problem(s) found:\n${failures.map((failure) => `  - ${failure}`).join('\n')}\n`,
  );
  process.exit(1);
}
process.stdout.write('✓ docs e2e smoke passed\n');
