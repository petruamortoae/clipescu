import type { Word } from "@/lib/ai/transcribe";
import { renderClip } from "@/lib/video/render";
import { clipSegments } from "@/lib/video/segments";
import type { Json } from "@/types/database";
import { uploadClipFile } from "./files";
import { removeTemp } from "./temp";

type ClipToRender = {
  id: string;
  campaign_id: string;
  start_s: number | null;
  end_s: number | null;
  segments?: Json | null;
  hook_text: string | null;
};

/** Upload attempts when nobody waits: about two minutes of a bad network. */
const PATIENT_UPLOADS = 15;

export type ClipPaths = { path_clean: string; path_captioned: string; thumbnail_path: string };

/**
 * Renders one library clip and uploads its three files to the bucket `clips`.
 * `onPlayable` runs when the clip can be watched, while the clean version is still
 * on its way: on a slow network that is half of the waiting.
 */
export async function renderAndUpload(
  clip: ClipToRender,
  sourcePath: string,
  words: Word[],
  onPlayable?: (paths: Omit<ClipPaths, "path_clean">) => Promise<void>,
): Promise<ClipPaths> {
  const segments = clipSegments(clip);
  if (!segments.length) throw new Error(`Clip ${clip.id} has no range`);
  const rendered = await renderClip({
    sourcePath,
    segments,
    words,
    hookText: clip.hook_text ?? "",
  });
  try {
    const folder = `${clip.campaign_id}/${clip.id}`;
    const paths: ClipPaths = {
      path_clean: `${folder}/clean.mp4`,
      path_captioned: `${folder}/captioned.mp4`,
      thumbnail_path: `${folder}/thumbnail.jpg`,
    };
    const uploadPlayable = (attempts?: number) =>
      Promise.all([
        uploadClipFile(rendered.captioned, paths.path_captioned, attempts),
        uploadClipFile(rendered.thumbnail, paths.thumbnail_path, attempts),
      ]);
    if (onPlayable) {
      await uploadPlayable();
      await onPlayable({ path_captioned: paths.path_captioned, thumbnail_path: paths.thumbnail_path });
      // The clip is already out, so this waits about two minutes for the network.
      await uploadClipFile(rendered.clean, paths.path_clean, PATIENT_UPLOADS);
    } else {
      // Nobody watches the screen for a library clip: better late than failed.
      await Promise.all([
        uploadPlayable(PATIENT_UPLOADS),
        uploadClipFile(rendered.clean, paths.path_clean, PATIENT_UPLOADS),
      ]);
    }
    return paths;
  } finally {
    // A leftover temp folder must not hide the real error, or fail a finished clip.
    // An antivirus may still hold a file that was just uploaded: tried again later.
    await removeTemp(rendered.dir);
  }
}
