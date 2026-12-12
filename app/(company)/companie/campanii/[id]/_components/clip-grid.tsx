"use client";

import { Download } from "lucide-react";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VideoCard } from "@/components/ui/video-card";
import { clipGenerated } from "@/lib/motion/presets";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { clipSegments } from "@/lib/video/segments";
import type { Tables } from "@/types/database";

export const clock = (seconds: number | null) => {
  const whole = Math.round(Number(seconds ?? 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** A list of clips. One video plays at a time on the whole page. */
export function ClipGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <ul
      onPlayCapture={(event) => {
        for (const video of document.querySelectorAll("video")) {
          if (video !== event.target) video.pause();
        }
      }}
      className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3", className)}
    >
      {children}
    </ul>
  );
}

type ClipTileProps = {
  clip: Pick<
    Tables<"library_clips">,
    "id" | "status" | "title" | "hook_text" | "pick_reason" | "start_s" | "end_s" | "segments" | "path_captioned" | "path_clean" | "thumbnail_path"
  >;
  showHook?: boolean;
  badge?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/** A finished clip with its player, or a placeholder while it is being cut. */
export function ClipTile({ clip, showHook, badge, className, children }: ClipTileProps) {
  const [supabase] = useState(createClient);
  const url = (path: string | null) =>
    path && supabase.storage.from("clips").getPublicUrl(path).data.publicUrl;

  if (!clip.path_captioned) {
    const failed = clip.status === "failed";
    return (
      <div className="flex flex-1 flex-col gap-3">
        <div
          className={cn(
            "grid aspect-9/16 place-items-center rounded-card border border-border",
            !failed && "skeleton",
          )}
        >
          {failed && <StatusBadge status="failed" />}
        </div>
        <p className="line-clamp-2 text-sm text-muted">{clip.title}</p>
        {children}
      </div>
    );
  }
  return (
    <motion.div variants={clipGenerated} initial="hidden" animate="show" className="flex min-w-0 flex-1">
      <VideoCard
        src={url(clip.path_captioned)}
        cleanSrc={url(clip.path_clean)}
        poster={url(clip.thumbnail_path)}
        title={clip.title ?? "Clip"}
        subtitle={showHook && clip.hook_text ? `„${clip.hook_text}”` : undefined}
        badge={badge}
        className={cn("min-w-0 flex-1", className)}
      >
        <p className="text-sm text-muted">{clip.pick_reason}</p>
        <p className="text-xs tabular-nums text-muted">
          {clipSegments(clip).map(({ start, end }) => `${clock(start)} – ${clock(end)}`).join(" + ")}
        </p>
        {children}
        <div className="flex flex-col gap-2">
          {([["cu", clip.path_captioned], ["fara", clip.path_clean]] as const).map(
            ([version, path]) =>
              path && (
                <Button key={version} asChild variant="secondary" className="h-auto min-h-11 px-3 py-1 text-center whitespace-normal">
                  <a href={supabase.storage.from("clips").getPublicUrl(path, { download: `clipescu-${clip.id}-${version}-efecte.mp4` }).data.publicUrl}>
                    <Download aria-hidden />
                    {version === "cu" ? "Descarcă cu efecte" : "Descarcă fără efecte"}
                  </a>
                </Button>
              ),
          )}
        </div>
      </VideoCard>
    </motion.div>
  );
}
