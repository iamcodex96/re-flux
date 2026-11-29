import { describe, expect, it } from '@jest/globals';
import { MOTION_ATTRIBUTE, MOTION_EVENT } from '../../apps/docs/src/motion/pageMotion';
import { createSiteMotion } from '../../apps/docs/src/motion/siteMotion';

/** Just enough of a browser window for the motion source. */
class FakeWindow extends EventTarget {
  readonly attributes = new Map<string, string>();
  osReduced = false;
  readonly mediaListeners = new Set<(event: { matches: boolean }) => void>();
  readonly document = new EventTarget() as EventTarget & {
    visibilityState: 'visible' | 'hidden';
    documentElement: { getAttribute: (name: string) => string | null };
  };

  constructor() {
    super();
    this.document.visibilityState = 'visible';
    this.document.documentElement = { getAttribute: (name: string) => this.attributes.get(name) ?? null };
  }

  matchMedia() {
    const self = this;
    return {
      get matches() {
        return self.osReduced;
      },
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) =>
        self.mediaListeners.add(listener),
      removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) =>
        self.mediaListeners.delete(listener),
    };
  }

  setPaused(paused: boolean) {
    if (paused) this.attributes.set(MOTION_ATTRIBUTE, 'paused');
    else this.attributes.delete(MOTION_ATTRIBUTE);
    this.dispatchEvent(new Event(MOTION_EVENT));
  }
}

function setup(osReduced = false) {
  const fake = new FakeWindow();
  fake.osReduced = osReduced;
  const source = createSiteMotion({
    window: fake as unknown as Window,
    document: fake.document as unknown as Document,
  });
  return { fake, source };
}

describe('Given the site motion source', () => {
  it('follows the OS preference when the user has not chosen', () => {
    expect(setup(false).source.snapshot).toEqual({ reducedMotion: false, visible: true });
    expect(setup(true).source.snapshot).toEqual({ reducedMotion: true, visible: true });
  });

  it('reports reduced motion when the user pauses motion, and follows the OS again once cleared', () => {
    const { fake, source } = setup(false);
    fake.setPaused(true);
    expect(source.snapshot.reducedMotion).toBe(true);
    fake.setPaused(false);
    expect(source.snapshot.reducedMotion).toBe(false);
  });

  it('emits on each change of the override', () => {
    const { fake, source } = setup(false);
    const seen: boolean[] = [];
    const subscription = source.state$.subscribe((state) => seen.push(state.reducedMotion));
    fake.setPaused(true);
    fake.setPaused(true);
    fake.setPaused(false);
    subscription.unsubscribe();
    expect(seen).toEqual([false, true, false]);
  });

  it('honours a paused attribute that was set before it was created', () => {
    const fake = new FakeWindow();
    fake.attributes.set(MOTION_ATTRIBUTE, 'paused');
    const source = createSiteMotion({
      window: fake as unknown as Window,
      document: fake.document as unknown as Document,
    });
    expect(source.snapshot.reducedMotion).toBe(true);
  });

  it('stops listening after destroy', () => {
    const { fake, source } = setup(false);
    source.destroy();
    source.destroy();
    fake.setPaused(true);
    expect(source.snapshot.reducedMotion).toBe(false);
  });
});
