import { BehaviorSubject } from 'rxjs';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { MotionPreferencesSnapshot, MotionPreferencesSource } from '@lib';
import type { QualityHandle } from './quality';
import type { QualityOverride, QualityReason, QualityTier } from './qualityGovernor';

/**
 * A scene's view of the quality governor. `tier` is 3 until the governor has loaded. `preferences` is the scene's
 * motion source with tier 0 (the "Static" choice) treated as reduced motion, so a scene needs no other poster path.
 * The governor and its wiring are imported lazily and never join the entry bundle.
 */
export function useQuality(base?: MotionPreferencesSource) {
  const tier = ref<QualityTier>(3);
  const reason = ref<QualityReason>('measured');
  const override = ref<QualityOverride>('auto');
  const mergedSource = new BehaviorSubject<MotionPreferencesSnapshot>(
    Object.freeze({ reducedMotion: base?.snapshot.reducedMotion ?? false, visible: base?.snapshot.visible ?? true }),
  );
  let handle: QualityHandle | null = null;
  const subscriptions: Array<{ unsubscribe(): void }> = [];
  let unmounted = false;

  const publish = (): void => {
    const next = Object.freeze({
      reducedMotion: (base?.snapshot.reducedMotion ?? false) || tier.value === 0,
      visible: base?.snapshot.visible ?? true,
    });
    const previous = mergedSource.value;
    if (next.reducedMotion !== previous.reducedMotion || next.visible !== previous.visible) mergedSource.next(next);
  };

  onMounted(async () => {
    if (base) subscriptions.push(base.state$.subscribe(publish));
    const { acquireQuality } = await import('./quality');
    const acquired = await acquireQuality();
    if (unmounted) {
      acquired.release();
      return;
    }
    handle = acquired;
    override.value = acquired.governor.override;
    tier.value = acquired.governor.tier;
    subscriptions.push(
      acquired.governor.tier$.subscribe((next) => {
        tier.value = next;
        publish();
      }),
      acquired.governor.reason$.subscribe((next) => {
        reason.value = next;
        override.value = acquired.governor.override;
      }),
    );
  });

  onBeforeUnmount(() => {
    unmounted = true;
    for (const subscription of subscriptions) subscription.unsubscribe();
    handle?.release();
    mergedSource.complete();
  });

  return {
    tier,
    reason,
    override,
    setOverride(next: QualityOverride) {
      override.value = next;
      handle?.setOverride(next);
    },
    preferences: {
      state$: mergedSource.asObservable(),
      get snapshot() {
        return mergedSource.value;
      },
    } satisfies MotionPreferencesSource,
  };
}
