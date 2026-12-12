// Ctrl+C reaches the ffmpeg children too (they share the console), so a handler
// can throw only because the worker is stopping. Handlers ask here before they
// record such an error as a real result.
let stopping = false;

export const isStopping = () => stopping;

export function requestStop(): void {
  stopping = true;
}

/**
 * For the moment an error is about to be recorded. On Windows the ffmpeg child can
 * die of Ctrl+C a moment before Node hears the same signal, so an error that comes
 * first waits a little for it. True when the worker is stopping.
 */
export async function stoppingSoon(waitMs = 300): Promise<boolean> {
  if (!stopping) await new Promise((resolve) => setTimeout(resolve, waitMs));
  return stopping;
}
