import { DEFAULT_SPRING_OPTIONS, stepSpring, type SpringOptions } from '@lib';

/**
 * The maths behind the Motion Design Lab (DESIGN-010): damping ratio, the sampled spring curve, and the exports. All
 * sampling goes through the engine's own `stepSpring`, so an exported curve is the curve the engine plays.
 */
export interface SpringSample {
  readonly timeMs: number;
  readonly value: number;
}

export interface SampledSpring {
  readonly samples: readonly SpringSample[];
  /** When the spring comes to rest, in milliseconds (capped). */
  readonly durationMs: number;
}

const SAMPLE_STEP_MS = 4;
const MAX_DURATION_MS = 4000;

/** ζ = c / (2 sqrt(k m)): below 1 the spring overshoots, at 1 it is critically damped, above 1 it creeps. */
export function dampingRatio(options: Pick<Required<SpringOptions>, 'stiffness' | 'damping' | 'mass'>): number {
  return options.damping / (2 * Math.sqrt(options.stiffness * options.mass));
}

export type DampingRegion = 'underdamped' | 'critical' | 'overdamped';

export function dampingRegion(ratio: number): DampingRegion {
  if (ratio < 0.95) return 'underdamped';
  if (ratio > 1.05) return 'overdamped';
  return 'critical';
}

/** Steps the spring from 0 towards 1 and records `(time, value)` until it rests or the cap is reached. */
export function sampleSpring(options: SpringOptions): SampledSpring {
  const samples: SpringSample[] = [{ timeMs: 0, value: 0 }];
  let state = { value: 0, velocity: 0 };
  let timeMs = 0;
  while (timeMs < MAX_DURATION_MS) {
    const next = stepSpring(state, 1, SAMPLE_STEP_MS, options);
    timeMs += SAMPLE_STEP_MS;
    state = { value: next.value, velocity: next.velocity };
    samples.push({ timeMs, value: next.value });
    if (next.settled) break;
  }
  return { samples, durationMs: timeMs };
}

function trim(value: number): string {
  return String(Number(value.toFixed(3)));
}

/**
 * A CSS `linear()` easing that follows the sampled spring. At most `stops` points (capped at 40), evenly spaced in
 * time, with the last one exactly 1. Returns the function text and the duration to pair it with.
 */
export function toLinearEasing(options: SpringOptions, stops = 40): { css: string; durationMs: number } {
  const count = Math.max(2, Math.min(40, Math.floor(stops)));
  const { samples, durationMs } = sampleSpring(options);
  const points = Array.from({ length: count }, (_, index) => {
    if (index === count - 1) return '1';
    const at = (index / (count - 1)) * durationMs;
    const sample = samples[Math.min(samples.length - 1, Math.round(at / SAMPLE_STEP_MS))];
    return trim(sample?.value ?? 1);
  });
  return { css: `linear(${points.join(', ')})`, durationMs };
}

export function cubicBezierExport(x1: number, y1: number, x2: number, y2: number): string {
  return `cubicBezier(${trim(x1)}, ${trim(y1)}, ${trim(x2)}, ${trim(y2)})`;
}

export function springOptionsExport(options: Pick<Required<SpringOptions>, 'stiffness' | 'damping' | 'mass'>): string {
  return `{ stiffness: ${options.stiffness}, damping: ${options.damping}, mass: ${options.mass} }`;
}

export const LAB_SPRING_DEFAULTS = {
  stiffness: DEFAULT_SPRING_OPTIONS.stiffness,
  damping: DEFAULT_SPRING_OPTIONS.damping,
  mass: DEFAULT_SPRING_OPTIONS.mass,
} as const;
