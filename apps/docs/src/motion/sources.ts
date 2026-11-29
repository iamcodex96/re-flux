/**
 * Registry of the motion primitives that are alive on the page (DESIGN-006). Scenes register while they are mounted
 * (`useMotionSource`), and the Telemetry Dock lists them. It holds plain descriptors, no timers and no subscriptions,
 * so an open dock never keeps the frame clock awake and a forgotten entry is only a stale row, never a running loop.
 */
export interface MotionSourceInfo {
  /** The public export this scene is built on, for example `RetargetableMotion`. */
  readonly primitive: string;
  /** What it drives in this scene. */
  readonly label: string;
}

export interface RegisteredMotionSource extends MotionSourceInfo {
  readonly id: number;
}

const sources = new Map<number, RegisteredMotionSource>();
const listeners = new Set<() => void>();
let nextId = 1;

function notify(): void {
  for (const listener of listeners) listener();
}

/** Registers a source and returns the function that removes it. Removing twice is safe. */
export function registerMotionSource(info: MotionSourceInfo): () => void {
  const id = nextId++;
  sources.set(id, { id, primitive: info.primitive, label: info.label });
  notify();
  return () => {
    if (sources.delete(id)) notify();
  };
}

export function listMotionSources(): RegisteredMotionSource[] {
  return [...sources.values()];
}

export function subscribeMotionSources(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
