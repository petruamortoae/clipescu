export const PROMPT_LIMIT = 3;
export const MAX_PROMPT_LENGTH = 500;
export const PROMPT_LIMIT_MESSAGE = "Ai folosit cele 3 cereri de azi.";
export const SLOW_JOB_MESSAGE = "Verificarea durează mai mult decât de obicei.";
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
