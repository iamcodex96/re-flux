import { take } from 'rxjs';
import type { Subscription } from 'rxjs';
import { frameCoordinator } from '@lib';

/**
 * `requestAnimationFrame` replacement for the docs: one callback on the next frame, through the shared
 * `frameCoordinator`, so there is one clock for the whole site (DESIGN-003). Cancel with `unsubscribe()`.
 * It uses `frames$` for a single frame and releases it, so it never holds the clock open.
 */
export function nextFrame(callback: (timestamp: number) => void): Subscription {
  return frameCoordinator.frames$.pipe(take(1)).subscribe((frame) => callback(frame.timestamp));
}
