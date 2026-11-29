/** Number scrubbing for the code blocks (DESIGN-009): clamping and stepping, shared by keyboard, drag and tap input. */
export interface ScrubSpec {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export function clampScrub(value: number, spec: ScrubSpec): number {
  if (!Number.isFinite(value)) return spec.min;
  return Math.min(spec.max, Math.max(spec.min, value));
}

/** Rounds to the step grid anchored at `min`, trimming float noise (0.1 + 0.2 never shows as 0.30000000000000004). */
export function snapScrub(value: number, spec: ScrubSpec): number {
  const steps = Math.round((clampScrub(value, spec) - spec.min) / spec.step);
  const decimals = (String(spec.step).split('.')[1] ?? '').length;
  return clampScrub(Number((spec.min + steps * spec.step).toFixed(decimals)), spec);
}

/** The value after a key press: arrows step, Shift (or PageUp/PageDown) steps ten times as far, Home/End jump. */
export function scrubKey(value: number, key: string, shift: boolean, spec: ScrubSpec): number | null {
  const unit = spec.step * (shift ? 10 : 1);
  switch (key) {
    case 'ArrowUp':
    case 'ArrowRight':
      return snapScrub(value + unit, spec);
    case 'ArrowDown':
    case 'ArrowLeft':
      return snapScrub(value - unit, spec);
    case 'PageUp':
      return snapScrub(value + spec.step * 10, spec);
    case 'PageDown':
      return snapScrub(value - spec.step * 10, spec);
    case 'Home':
      return spec.min;
    case 'End':
      return spec.max;
    default:
      return null;
  }
}

/** The value after dragging `deltaPx` horizontally; one step per `pxPerStep` pixels, ten times further with Shift. */
export function scrubDrag(start: number, deltaPx: number, shift: boolean, spec: ScrubSpec, pxPerStep = 4): number {
  return snapScrub(start + Math.round(deltaPx / pxPerStep) * spec.step * (shift ? 10 : 1), spec);
}
