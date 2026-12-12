import { rm } from "node:fs/promises";
import type { Word } from "@/lib/ai/transcribe";
import { renderClip } from "@/lib/video/render";
import { uploadClipFile } from "./files";

type ClipToRender = {
  id: string;
  campaign_id: string;
  start_s: number | null;
  end_s: number | null;
  hook_text: string | null;
};

export type ClipPaths = { path_clean: string; path_captioned: string; thumbnail_path: string };

/** Renders one library clip and uploads its three files to the bucket `clips`. */
export async function renderAndUpload(
  clip: ClipToRender,
  sourcePath: string,
  words: Word[],
): Promise<ClipPaths> {
  if (clip.start_s === null || clip.end_s === null) throw new Error(`Clip ${clip.id} has no range`);
  const rendered = await renderClip({
    sourcePath,
    start: Number(clip.start_s),
    end: Number(clip.end_s),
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
    await Promise.all([
      uploadClipFile(rendered.clean, paths.path_clean),
      uploadClipFile(rendered.captioned, paths.path_captioned),
      uploadClipFile(rendered.thumbnail, paths.thumbnail_path),
    ]);
    return paths;
  } finally {
    await rm(rendered.dir, { recursive: true, force: true });
  }
}
