// Ctrl+C reaches the ffmpeg children too (they share the console), so a handler
// can throw only because the worker is stopping. Handlers ask here before they
// record such an error as a real result.
let stopping = false;

export const isStopping = () => stopping;

export function requestStop(): void {
  stopping = true;
}
