/**
 * The page-level "Pause motion" control, shared by the header switch and the site motion source.
 *
 * This file is small and imports nothing (no rxjs), because the header switch lives in the entry bundle. The user
 * choice is a plain `data-rx-motion` attribute on `<html>` plus a DOM event, so the lazy site source
 * (`siteMotion.ts`) and the switch never import each other.
 */
export const MOTION_ATTRIBUTE = 'data-rx-motion';
export const MOTION_EVENT = 'rx-motion-change';
export const MOTION_STORAGE_KEY = 're-flux-motion';

export type MotionOverride = 'paused' | null;

export function readMotionOverride(root: Pick<Element, 'getAttribute'>): MotionOverride {
  return root.getAttribute(MOTION_ATTRIBUTE) === 'paused' ? 'paused' : null;
}

/** Applies a choice to `<html>`, stores it, and tells the site motion source. */
export function setMotionOverride(override: MotionOverride, win: Window = window): void {
  const root = win.document.documentElement;
  if (override === 'paused') root.setAttribute(MOTION_ATTRIBUTE, 'paused');
  else root.removeAttribute(MOTION_ATTRIBUTE);
  try {
    if (override === 'paused') win.localStorage.setItem(MOTION_STORAGE_KEY, 'paused');
    else win.localStorage.removeItem(MOTION_STORAGE_KEY);
  } catch {
    // Private browsing or blocked storage: the choice still applies for this page view.
  }
  win.dispatchEvent(new Event(MOTION_EVENT));
}

/** Restores the stored choice before the app mounts, so no scene starts and is then stopped. */
export function restoreMotionOverride(win: Window = window): void {
  try {
    if (win.localStorage.getItem(MOTION_STORAGE_KEY) === 'paused') {
      win.document.documentElement.setAttribute(MOTION_ATTRIBUTE, 'paused');
    }
  } catch {
    // Storage unavailable: nothing to restore.
  }
}

/** The OS reduced-motion preference, for the switch's initial state. The only entry-safe reader (no rxjs here). */
export function osPrefersReducedMotion(win: Window = window): boolean {
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
