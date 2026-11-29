import type { SpringOptions } from '@lib';
import { DEFAULT_SPRING_OPTIONS } from '@lib';

/**
 * Motion tokens of the docs site (DESIGN-004). The CSS custom properties in `styles/abstracts/_tokens.scss`
 * (`--rx-ease-*`, `--rx-motion-*`) and these values describe the same curves, so a CSS transition and an engine
 * animation of the same kind feel alike. `tests/docs/motionTokens.test.ts` keeps the two sides together.
 */
export const durations = Object.freeze({ instant: 100, quick: 160, standard: 240, deliberate: 420 });

/** The cubic-bezier control points of each `--rx-ease-*` token and the engine easing it stands for. */
export const easingTokens = Object.freeze({
  standard: Object.freeze({ bezier: [0.33, 1, 0.68, 1] as const, engineEasing: 'easeOutCubic' }),
  enter: Object.freeze({ bezier: [0.22, 1, 0.36, 1] as const, engineEasing: 'easeOutQuint' }),
  exit: Object.freeze({ bezier: [0.32, 0, 0.67, 0] as const, engineEasing: 'easeInCubic' }),
  move: Object.freeze({ bezier: [0.65, 0, 0.35, 1] as const, engineEasing: 'easeInOutCubic' }),
});

/** Spring presets for docs scenes. `standard` is the engine default, so a scene with no options matches it. */
export const springPresets: Readonly<Record<'snappy' | 'standard' | 'gentle' | 'playful', SpringOptions>> = Object.freeze({
  snappy: Object.freeze({ stiffness: 420, damping: 34 }),
  standard: Object.freeze({ stiffness: DEFAULT_SPRING_OPTIONS.stiffness, damping: DEFAULT_SPRING_OPTIONS.damping }),
  gentle: Object.freeze({ stiffness: 140, damping: 26 }),
  playful: Object.freeze({ stiffness: 300, damping: 14 }),
});
