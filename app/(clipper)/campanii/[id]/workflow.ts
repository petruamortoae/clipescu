import { PROMPT_ATTEMPT_LIMIT, PROMPT_LIMIT } from "@/lib/limits";

// One source for the app and the worker. Re-exported for the imports that were here first.
export { PROMPT_ATTEMPT_LIMIT, PROMPT_LIMIT };
export const MAX_PROMPT_LENGTH = 500;
export const PROMPT_LIMIT_MESSAGE = "Ai folosit cele 3 cereri de azi.";
export const PROMPT_ATTEMPT_MESSAGE = `Ai făcut ${PROMPT_ATTEMPT_LIMIT} încercări azi. Revino mâine.`;
export const GUEST_MESSAGE = "Creează-ți un cont ca să ceri colaje și să încarci clipuri.";
export const SLOW_JOB_MESSAGE = "Verificarea durează mai mult decât de obicei.";
// While the worker machine is off (lib/worker-status.ts). These replace the two messages above.
export { WORKER_PAUSED_MESSAGE as PAUSED_PROMPT_MESSAGE } from "@/lib/worker-status";
export const PAUSED_JOB_MESSAGE = "Verificarea e în pauză acum. Clipul tău rămâne în coadă și e verificat automat când verificarea repornește.";
export const SLOW_PROMPT_MESSAGE = "Colajul durează mai mult decât de obicei. Rămâne în coadă, nu trebuie să îl ceri din nou.";
/** The file limit of the Supabase free plan. The contract allows 100. */
const MAX_UPLOAD_MB = 50;
export const VIDEO_HINT = `Alege un fișier MP4 sau MOV de cel mult ${MAX_UPLOAD_MB} MB.`;
export const platforms = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" };

export function videoExtension(type: string, size: number) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_MB * 1024 * 1024) return null;
  if (type === "video/mp4") return "mp4";
  if (type === "video/quicktime") return "mov";
  return null;
}

export function uploadLimitMessage(limit: number) {
  return "Ai atins limita de " + limit + (limit === 1 ? " clip" : " clipuri") +
    " pe zi la această campanie. Calitate, nu cantitate.";
}

// S0 has no download history table. Only remember IDs on this device.
export function downloadKey(campaignId: string, clipperId: string, clipId: string) {
  return ["clipescu", "download", campaignId, clipperId, clipId].join(":");
}
