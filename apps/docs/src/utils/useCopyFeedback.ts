import { onBeforeUnmount, ref } from 'vue';

/** Copies text and reports "copied" (or a failure) for a moment; one composable instead of a timer per component. */
export function useCopyFeedback(resetMs = 1600) {
  const copied = ref(false);
  const failed = ref(false);
  let timer: number | undefined;

  async function copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      copied.value = true;
      failed.value = false;
    } catch {
      copied.value = false;
      failed.value = true;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      copied.value = false;
      failed.value = false;
    }, resetMs);
  }

  onBeforeUnmount(() => window.clearTimeout(timer));
  return { copied, failed, copy };
}
