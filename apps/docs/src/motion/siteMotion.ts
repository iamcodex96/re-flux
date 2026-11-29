import { BehaviorSubject, type Observable } from 'rxjs';
import { MotionPreferences, type MotionPreferencesOptions, type MotionPreferencesSnapshot, type MotionPreferencesSource } from '@lib';
import { MOTION_EVENT, readMotionOverride } from './pageMotion';

/**
 * The one motion source of the docs site (DESIGN-003). It folds the user's "Pause motion" choice into the OS
 * preference and page visibility, so every scene asks one place. This is the only file in `apps/docs/src` that reads
 * `prefers-reduced-motion` (through the engine's `MotionPreferences`).
 *
 * It is lazy: `App.vue` never imports it, only the scenes do.
 */
export interface SiteMotion extends MotionPreferencesSource {
  /** Removes every listener. Safe to call more than once. */
  destroy(): void;
}

export function createSiteMotion(options: MotionPreferencesOptions = {}): SiteMotion {
  const windowRef = options.window ?? (typeof window !== 'undefined' ? window : undefined);
  const documentRef = options.document ?? windowRef?.document;
  const inner = new MotionPreferences({ ...options, ...(windowRef ? { window: windowRef } : {}) });
  const isPaused = () => (documentRef ? readMotionOverride(documentRef.documentElement) === 'paused' : false);
  const combine = (base: MotionPreferencesSnapshot): MotionPreferencesSnapshot =>
    Object.freeze({ reducedMotion: base.reducedMotion || isPaused(), visible: base.visible });

  const subject = new BehaviorSubject<MotionPreferencesSnapshot>(combine(inner.snapshot));
  const publish = (): void => {
    const next = combine(inner.snapshot);
    const previous = subject.value;
    if (next.reducedMotion !== previous.reducedMotion || next.visible !== previous.visible) subject.next(next);
  };
  const innerSubscription = inner.state$.subscribe(publish);
  windowRef?.addEventListener(MOTION_EVENT, publish);

  let destroyed = false;
  return {
    state$: subject.asObservable() as Observable<MotionPreferencesSnapshot>,
    get snapshot() {
      return subject.value;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      windowRef?.removeEventListener(MOTION_EVENT, publish);
      innerSubscription.unsubscribe();
      inner.destroy();
      subject.complete();
    },
  };
}

let shared: SiteMotion | null = null;

/** The app-wide source, created on first use. */
export function getSiteMotion(): SiteMotion {
  shared ??= createSiteMotion();
  return shared;
}
