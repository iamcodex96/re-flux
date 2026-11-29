import { onBeforeUnmount, onMounted } from 'vue';
import { registerMotionSource, type MotionSourceInfo } from './sources';

/** Registers the calling scene's primitive with the Telemetry Dock for as long as the scene is mounted. */
export function useMotionSource(info: MotionSourceInfo): void {
  let unregister: (() => void) | null = null;
  onMounted(() => {
    unregister = registerMotionSource(info);
  });
  onBeforeUnmount(() => {
    unregister?.();
    unregister = null;
  });
}
