import { describe, expect, it } from '@jest/globals';
import {
  cubicBezierExport,
  dampingRatio,
  dampingRegion,
  sampleSpring,
  toLinearEasing,
} from '../../apps/docs/src/utils/motionLab';

describe('Given the motion lab maths', () => {
  it('exports a spring to a linear() easing of at most 40 stops that ends exactly at 1', () => {
    const { css, durationMs } = toLinearEasing({ stiffness: 260, damping: 30 }, 40);
    expect(css).toMatch(/^linear\(.+\)$/);
    const stops = css.slice('linear('.length, -1).split(', ');
    expect(stops).toHaveLength(40);
    expect(stops.at(-1)).toBe('1');
    expect(stops[0]).toBe('0');
    expect(durationMs).toBeGreaterThan(100);
    for (const stop of stops) expect(Number.isFinite(Number(stop))).toBe(true);
  });

  it('caps the number of stops at 40 and never goes below 2', () => {
    expect(toLinearEasing({ stiffness: 260, damping: 30 }, 200).css.split(',').length).toBe(40);
    expect(toLinearEasing({ stiffness: 260, damping: 30 }, 0).css.split(',').length).toBe(2);
  });

  it('samples the real engine: an underdamped spring overshoots and an overdamped one does not', () => {
    const peak = (options: { stiffness: number; damping: number }) =>
      Math.max(...sampleSpring(options).samples.map((sample) => sample.value));
    expect(peak({ stiffness: 260, damping: 12 })).toBeGreaterThan(1.05);
    expect(peak({ stiffness: 120, damping: 60 })).toBeLessThanOrEqual(1.0001);
  });

  it('classifies the damping ratio into the three regions', () => {
    expect(dampingRegion(dampingRatio({ stiffness: 100, damping: 20, mass: 1 }))).toBe('critical');
    expect(dampingRegion(dampingRatio({ stiffness: 100, damping: 8, mass: 1 }))).toBe('underdamped');
    expect(dampingRegion(dampingRatio({ stiffness: 100, damping: 40, mass: 1 }))).toBe('overdamped');
  });

  it('formats a cubicBezier export without float noise', () => {
    expect(cubicBezierExport(0.1 + 0.2, 0, 0.58, 1)).toBe('cubicBezier(0.3, 0, 0.58, 1)');
  });
});
