import { frameCoordinator } from '@lib';
import { getSiteMotion } from './siteMotion';
import type { QualityGovernor, QualityOverride, QualityTier } from './qualityGovernor';

/**
 * Connects the quality governor to the page (DESIGN-005): frame intervals come from `frameCoordinator.metrics$`
 * (never `frames$`, which would keep the clock awake), visibility and reduced motion from the site motion source,
 * and the user's choice from storage. It is lazy and shared: the first scene that needs it creates it, the last one
 * to leave tears it down. Observing `metrics$` turns frame timing on app-wide (two `performance.now()` calls per
 * frame), so nothing observes it while no scene is mounted.
 */
const STORAGE_KEY = 're-flux-quality';
const OVERRIDES: readonly QualityOverride[] = ['auto', 'high', 'medium', 'low', 'static'];

export interface QualityHandle {
  readonly governor: QualityGovernor;
  setOverride(override: QualityOverride): void;
  release(): void;
}

/** Where a device is likely to start: save-data or a small or touch-first device begins lower. */
export function suggestInitialTier(): QualityTier {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return 1;
  const coarseNarrow = matchMedia('(pointer: coarse)').matches && innerWidth < 700;
  const fewCores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency < 4;
  const littleMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4;
  return coarseNarrow || fewCores || littleMemory ? 2 : 3;
}

function readStoredOverride(): QualityOverride {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as QualityOverride | null;
    return stored && OVERRIDES.includes(stored) ? stored : 'auto';
  } catch {
    return 'auto';
  }
}

let shared: Promise<{ governor: QualityGovernor; dispose: () => void }> | null = null;
let holders = 0;

async function create() {
  const { createQualityGovernor } = await import('./qualityGovernor');
  const site = getSiteMotion();
  const governor = createQualityGovernor(suggestInitialTier());
  governor.setReducedMotion(site.snapshot.reducedMotion);
  governor.setVisible(site.snapshot.visible);
  governor.override = readStoredOverride();

  const motionSubscription = site.state$.subscribe((state) => {
    governor.setReducedMotion(state.reducedMotion);
    governor.setVisible(state.visible);
  });
  let lastAt = 0;
  let lastTotal = -1;
  const metricsSubscription = frameCoordinator.metrics$.subscribe((metrics) => {
    if (!metrics.clockActive) {
      lastAt = 0;
      return;
    }
    if (metrics.totalFrames === lastTotal) return;
    lastTotal = metrics.totalFrames;
    const now = performance.now();
    if (lastAt > 0) governor.observe(now - lastAt, metrics.lastFrameWorkMs);
    lastAt = now;
  });
  return {
    governor,
    dispose: () => {
      metricsSubscription.unsubscribe();
      motionSubscription.unsubscribe();
    },
  };
}

export async function acquireQuality(): Promise<QualityHandle> {
  holders += 1;
  shared ??= create();
  const instance = await shared;
  let released = false;
  return {
    governor: instance.governor,
    setOverride(override) {
      instance.governor.override = override;
      try {
        if (override === 'auto') localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, override);
      } catch {
        // Storage unavailable: the choice holds for this page view.
      }
    },
    release() {
      if (released) return;
      released = true;
      holders -= 1;
      if (holders === 0) {
        instance.dispose();
        shared = null;
      }
    },
  };
}
