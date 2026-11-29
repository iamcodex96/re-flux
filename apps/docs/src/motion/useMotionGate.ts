import { BehaviorSubject } from 'rxjs';
import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import type { MotionPreferencesSnapshot, MotionPreferencesSource } from '@lib';
import { getSiteMotion } from './siteMotion';

export interface MotionGateOptions {
  /** How far outside the viewport counts as on screen. One policy for the whole site. */
  readonly rootMargin?: string;
  readonly threshold?: number;
}

export interface MotionGate {
  /** Motion may run: no reduced motion, page visible, element on screen. */
  readonly active: Readonly<Ref<boolean>>;
  readonly reducedMotion: Readonly<Ref<boolean>>;
  /** The page (tab) is visible. */
  readonly visible: Readonly<Ref<boolean>>;
  /** The element intersects the viewport (with the root margin). */
  readonly onScreen: Readonly<Ref<boolean>>;
  /** The same decision as a source an engine animation can take: it folds in element visibility. */
  readonly preferences: MotionPreferencesSource;
}

export const GATE_ROOT_MARGIN = '120px';
export const GATE_THRESHOLD = 0.05;

/**
 * Per-element motion gate over the site source: OS preference, the user's Pause motion choice, page visibility
 * and element visibility, with one threshold policy for every scene. Call it in `setup()`.
 */
export function useMotionGate(element: Ref<Element | null>, options: MotionGateOptions = {}): MotionGate {
  const site = getSiteMotion();
  const reducedMotion = ref(site.snapshot.reducedMotion);
  const visible = ref(site.snapshot.visible);
  const onScreen = ref(typeof IntersectionObserver === 'undefined');
  const source = new BehaviorSubject<MotionPreferencesSnapshot>(
    Object.freeze({ reducedMotion: reducedMotion.value, visible: visible.value && onScreen.value }),
  );
  const publish = (): void => {
    const next = Object.freeze({ reducedMotion: reducedMotion.value, visible: visible.value && onScreen.value });
    if (next.reducedMotion !== source.value.reducedMotion || next.visible !== source.value.visible) source.next(next);
  };

  let siteSubscription: { unsubscribe(): void } | null = null;
  let observer: IntersectionObserver | null = null;

  onMounted(() => {
    siteSubscription = site.state$.subscribe((state) => {
      reducedMotion.value = state.reducedMotion;
      visible.value = state.visible;
      publish();
    });
    if (typeof IntersectionObserver !== 'undefined' && element.value) {
      observer = new IntersectionObserver(
        (entries) => {
          onScreen.value = entries.some((entry) => entry.isIntersecting);
          publish();
        },
        { rootMargin: options.rootMargin ?? GATE_ROOT_MARGIN, threshold: options.threshold ?? GATE_THRESHOLD },
      );
      observer.observe(element.value);
    } else {
      onScreen.value = true;
      publish();
    }
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    siteSubscription?.unsubscribe();
    source.complete();
  });

  return {
    active: computed(() => !reducedMotion.value && visible.value && onScreen.value),
    reducedMotion,
    visible,
    onScreen,
    preferences: {
      state$: source.asObservable(),
      get snapshot() {
        return source.value;
      },
    },
  };
}
