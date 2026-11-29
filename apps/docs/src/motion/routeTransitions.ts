import type { Router } from 'vue-router';
import { Tween } from '@lib';
import { bindSvgPathMorph } from '@lib/svg';
import { nextFrame } from './nextFrame';
import { osPrefersReducedMotion, readMotionOverride } from './pageMotion';
import type { Subscription } from 'rxjs';

/**
 * DESIGN-014: route transitions, loaded after the first idle callback so none of it is in the entry.
 * - A View Transition cross-fades the page while the header stays put (feature-detected).
 * - A decorative brand-mark ring morphs between two shapes on every navigation (docs-owned SVG).
 * Both are skipped under reduced motion or when motion is paused. Focus handling stays in `App.vue`.
 */
const RING_A = 'M16 3 C23 3 29 9 29 16 C29 23 23 29 16 29 C9 29 3 23 3 16 C3 9 9 3 16 3 Z';
const RING_B = 'M16 2 C20 8 24 12 30 16 C24 20 20 24 16 30 C12 24 8 20 2 16 C8 12 12 8 16 2 Z';
const SAFETY_TIMEOUT_MS = 1500;
const MORPH_MS = 650;

function motionAllowed(): boolean {
  return !osPrefersReducedMotion() && readMotionOverride(document.documentElement) !== 'paused';
}

export function installRouteTransitions(router: Router): () => void {
  const ring = document.querySelector<SVGPathElement>('[data-brand-morph]');
  let toRing = true;
  let morph: Subscription | null = null;
  let tween: Tween<number> | null = null;
  let finish: (() => void) | null = null;
  let safety: number | undefined;

  const settle = (): void => {
    window.clearTimeout(safety);
    document.documentElement.removeAttribute('data-rx-transition');
    finish?.();
    finish = null;
  };

  const removeBefore = router.beforeResolve(async (to, from) => {
    const start = (document as Document & { startViewTransition?: (update: () => Promise<void>) => unknown }).startViewTransition;
    if (!start || !from.name || to.path === from.path || !motionAllowed()) return;
    await new Promise<void>((started) => {
      document.documentElement.setAttribute('data-rx-transition', '');
      safety = window.setTimeout(settle, SAFETY_TIMEOUT_MS);
      start.call(document, () => new Promise<void>((done) => { finish = done; started(); }));
    });
  });

  const removeAfter = router.afterEach((to, from) => {
    // Let Vue commit the new route before the transition captures the new state.
    nextFrame(settle);
    if (!ring || !from.name || to.path === from.path || !motionAllowed()) return;
    morph?.unsubscribe();
    tween?.stop();
    const [a, b] = toRing ? [RING_A, RING_B] : [RING_B, RING_A];
    toRing = !toRing;
    tween = new Tween({ from: 0, to: 1, duration: MORPH_MS, easing: 'easeInOutCubic' });
    morph = bindSvgPathMorph(ring, tween.value$, a, b);
    tween.play();
  });
  const removeError = router.onError(settle);

  return () => {
    removeBefore();
    removeAfter();
    removeError();
    morph?.unsubscribe();
    tween?.stop();
    settle();
  };
}
