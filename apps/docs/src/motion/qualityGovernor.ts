import { BehaviorSubject, type Observable } from 'rxjs';

/**
 * Quality governor (DESIGN-005): scales scene richness with measured frame time. This file is the pure core: it is
 * fed frame intervals and engine work times and never touches the page, so it is unit-tested with synthetic frames.
 * `quality.ts` connects it to `frameCoordinator.metrics$` (never `frames$`, which would keep the clock awake).
 *
 * Tiers: 3 high, 2 medium, 1 low, 0 static poster. Automatic changes move between 3 and 1; 0 is reduced motion or
 * the user's "Static" choice.
 */
export type QualityTier = 0 | 1 | 2 | 3;
export type QualityOverride = 'auto' | 'high' | 'medium' | 'low' | 'static';
export type QualityReason = 'measured' | 'locked' | 'override' | 'reduced-motion';

const CALIBRATION_FRAMES = 30;
const DOWNGRADE_FRAMES = 45;
const UPGRADE_FRAMES = 240;
const SETTLE_FRAMES = 10;
const UPGRADE_GAP_MS = 5000;
const LOCK_AFTER_OSCILLATIONS = 2;
const SMOOTHING = 0.5;
const TIER_OF: Record<QualityOverride, QualityTier | null> = { auto: null, high: 3, medium: 2, low: 1, static: 0 };

export interface QualityGovernor {
  readonly tier$: Observable<QualityTier>;
  readonly reason$: Observable<QualityReason>;
  readonly tier: QualityTier;
  override: QualityOverride;
  /** One rendered frame: the interval since the previous frame and the engine work of this frame, in ms. */
  observe(deltaMs: number, workMs: number): void;
  setVisible(visible: boolean): void;
  setReducedMotion(reduced: boolean): void;
}

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

export function createQualityGovernor(initialTier: QualityTier = 3): QualityGovernor {
  const maxTier = initialTier || 3;
  const tier$ = new BehaviorSubject<QualityTier>(initialTier);
  const reason$ = new BehaviorSubject<QualityReason>('measured');
  let override: QualityOverride = 'auto';
  let reduced = false;
  let visible = true;
  let skip = 0;
  let deltas: number[] = [];
  let works: number[] = [];
  let interval = 0;
  let smoothDelta = 0;
  let smoothWork = 0;
  let slowRun = 0;
  let fastRun = 0;
  let elapsed = 0;
  let lastUpgradeAt = Number.NEGATIVE_INFINITY;
  let upgradedSinceDown = false;
  let oscillations = 0;
  let locked = false;

  const set = (tier: QualityTier, reason: QualityReason): void => {
    reason$.next(reason);
    if (tier !== tier$.value) tier$.next(tier);
  };
  /** The tier the settings ask for, ignoring measurement. */
  const forced = (): QualityTier | null => (reduced ? 0 : TIER_OF[override]);
  const apply = (): void => {
    const tier = forced();
    if (tier !== null) set(tier, reduced ? 'reduced-motion' : 'override');
    else set(locked ? tier$.value : maxTier, locked ? 'locked' : 'measured');
  };

  return {
    tier$: tier$.asObservable(),
    reason$: reason$.asObservable(),
    get tier() {
      return tier$.value;
    },
    get override() {
      return override;
    },
    set override(next: QualityOverride) {
      override = next;
      apply();
    },
    setReducedMotion(next) {
      reduced = next;
      apply();
    },
    setVisible(next) {
      visible = next;
      if (next) skip = SETTLE_FRAMES;
    },
    observe(deltaMs, workMs) {
      if (!visible || forced() !== null) return;
      if (skip > 0) {
        skip -= 1;
        return;
      }
      if (interval === 0) {
        deltas.push(deltaMs);
        works.push(workMs);
        if (deltas.length < CALIBRATION_FRAMES) return;
        interval = median(deltas);
        smoothDelta = interval;
        smoothWork = median(works);
        deltas = works = [];
        return;
      }
      elapsed += deltaMs;
      smoothDelta = SMOOTHING * deltaMs + (1 - SMOOTHING) * smoothDelta;
      smoothWork = SMOOTHING * workMs + (1 - SMOOTHING) * smoothWork;
      slowRun = smoothDelta > 1.3 * interval || smoothWork > 0.5 * interval ? slowRun + 1 : 0;
      fastRun = smoothDelta < 1.1 * interval && smoothWork < 0.25 * interval ? fastRun + 1 : 0;
      if (slowRun >= DOWNGRADE_FRAMES && tier$.value > 1) {
        if (upgradedSinceDown) oscillations += 1;
        upgradedSinceDown = false;
        locked = oscillations >= LOCK_AFTER_OSCILLATIONS;
        slowRun = fastRun = 0;
        smoothDelta = interval;
        smoothWork = 0;
        set((tier$.value - 1) as QualityTier, locked ? 'locked' : 'measured');
      } else if (fastRun >= UPGRADE_FRAMES && tier$.value < maxTier && !locked && elapsed - lastUpgradeAt >= UPGRADE_GAP_MS) {
        lastUpgradeAt = elapsed;
        upgradedSinceDown = true;
        slowRun = fastRun = 0;
        set((tier$.value + 1) as QualityTier, 'measured');
      }
    },
  };
}
