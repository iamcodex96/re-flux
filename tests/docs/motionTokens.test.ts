import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { DEFAULT_SPRING_OPTIONS, Easings, cubicBezier } from '../../src';
import { durations, easingTokens, springPresets } from '../../apps/docs/src/motion/tokens';

/**
 * The CSS curves are the standard cubic-bezier approximations of the polynomial engine easings, so exact equality is
 * not expected. 0.02 is the largest gap allowed between a token and its engine easing at t = 0.1 ... 0.9.
 */
const TOLERANCE = 0.02;

describe('Given the easing tokens', () => {
  for (const [name, token] of Object.entries(easingTokens)) {
    it(`--rx-ease-${name} stays within ${TOLERANCE} of ${token.engineEasing}`, () => {
      const [x1, y1, x2, y2] = token.bezier;
      const curve = cubicBezier(x1, y1, x2, y2);
      const engine = Easings[token.engineEasing];
      expect(engine).toBeDefined();
      for (let step = 1; step <= 9; step += 1) {
        const t = step / 10;
        expect(Math.abs(curve(t) - engine?.(t)!)).toBeLessThan(TOLERANCE);
      }
    });
  }

  it('matches the CSS custom properties of the stylesheet', () => {
    const css = readFileSync(path.join(process.cwd(), 'apps/docs/src/styles/abstracts/_tokens.scss'), 'utf8');
    for (const [name, token] of Object.entries(easingTokens)) {
      expect(css).toContain(`--rx-ease-${name}: cubic-bezier(${token.bezier.join(', ')});`);
    }
    for (const [name, value] of Object.entries(durations)) {
      expect(css).toContain(`--rx-motion-${name}: ${value}ms;`);
    }
  });
});

describe('Given the spring presets', () => {
  it('standard is the engine default', () => {
    expect(springPresets.standard).toEqual({
      stiffness: DEFAULT_SPRING_OPTIONS.stiffness,
      damping: DEFAULT_SPRING_OPTIONS.damping,
    });
  });
});
