import { describe, expect, it } from '@jest/globals';
import {
  createQualityGovernor,
  type QualityGovernor,
  type QualityReason,
  type QualityTier,
} from '../../apps/docs/src/motion/qualityGovernor';

const FAST = 16.7;
const SLOW = 33;

function feed(governor: QualityGovernor, frames: number, delta: number, work = 1): void {
  for (let index = 0; index < frames; index += 1) governor.observe(delta, work);
}

function watch(governor: QualityGovernor) {
  const tiers: QualityTier[] = [];
  const reasons: QualityReason[] = [];
  governor.tier$.subscribe((tier) => tiers.push(tier));
  governor.reason$.subscribe((reason) => reasons.push(reason));
  return { tiers, reasons };
}

/** 60 fast frames: 30 calibrate, 30 settle. */
function calibrated(): QualityGovernor {
  const governor = createQualityGovernor(3);
  feed(governor, 60, FAST);
  return governor;
}

describe('Given the quality governor at tier 3', () => {
  it('drops to tier 2 on the 45th slow frame and not earlier', () => {
    const governor = calibrated();
    feed(governor, 44, SLOW);
    expect(governor.tier).toBe(3);
    feed(governor, 1, SLOW);
    expect(governor.tier).toBe(2);
  });

  it('does not downgrade for short slow bursts', () => {
    const governor = calibrated();
    for (let burst = 0; burst < 5; burst += 1) {
      feed(governor, 30, SLOW);
      feed(governor, 30, FAST);
    }
    expect(governor.tier).toBe(3);
  });

  it('also downgrades when the engine work is more than half the frame interval', () => {
    const governor = calibrated();
    feed(governor, 50, FAST, FAST * 0.8);
    expect(governor.tier).toBe(2);
  });

  it('upgrades exactly once after 240 fast frames following a downgrade', () => {
    const governor = calibrated();
    const { tiers } = watch(governor);
    feed(governor, 45, SLOW);
    feed(governor, 240, FAST);
    expect(tiers).toEqual([3, 2, 3]);
  });

  it('locks the lower tier after two down and up oscillations and reports "locked"', () => {
    const governor = calibrated();
    const { reasons } = watch(governor);
    for (let cycle = 0; cycle < 2; cycle += 1) {
      feed(governor, 45, SLOW);
      feed(governor, 240, FAST);
    }
    feed(governor, 45, SLOW);
    expect(governor.tier).toBe(2);
    feed(governor, 2000, FAST);
    expect(governor.tier).toBe(2);
    expect(reasons.at(-1)).toBe('locked');
  });

  it('never goes below tier 1 by itself', () => {
    const governor = calibrated();
    feed(governor, 45 * 6, SLOW);
    expect(governor.tier).toBe(1);
  });

  it('ignores a huge interval after the tab becomes visible again', () => {
    const governor = calibrated();
    governor.setVisible(false);
    feed(governor, 20, 2000);
    governor.setVisible(true);
    feed(governor, 10, 2000);
    feed(governor, 100, FAST);
    expect(governor.tier).toBe(3);
  });
});

describe('Given overrides and reduced motion', () => {
  it('forces the tier of an override and stops measuring', () => {
    const governor = calibrated();
    governor.override = 'low';
    expect(governor.tier).toBe(1);
    feed(governor, 500, FAST);
    expect(governor.tier).toBe(1);
    governor.override = 'static';
    expect(governor.tier).toBe(0);
    governor.override = 'auto';
    expect(governor.tier).toBe(3);
  });

  it('is at tier 0 under reduced motion, whatever the override', () => {
    const governor = calibrated();
    const { reasons } = watch(governor);
    governor.setReducedMotion(true);
    governor.override = 'high';
    expect(governor.tier).toBe(0);
    expect(reasons.at(-1)).toBe('reduced-motion');
    governor.setReducedMotion(false);
    expect(governor.tier).toBe(3);
  });

  it('starts at a lower initial tier and never upgrades past it', () => {
    const governor = createQualityGovernor(2);
    feed(governor, 60, FAST);
    feed(governor, 2000, FAST);
    expect(governor.tier).toBe(2);
  });
});
