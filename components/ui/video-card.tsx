"use client";

import { Play } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type VideoCardProps = {
  /** Public or signed URL. Without it the card shows only the poster. */
  src?: string | null;
  poster?: string | null;
  title: string;
  /** Second line, e.g. the hook text. */
  subtitle?: ReactNode;
  /** Overlaid on the top left corner of the video. */
  badge?: ReactNode;
  /** Actions under the text, e.g. download buttons. */
  children?: ReactNode;
  className?: string;
};

/** Vertical 9:16 clip card. Plays on tap, pauses on the native controls. */
function VideoCard({ src, poster, title, subtitle, badge, children, className }: VideoCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  return (
    <div
      data-slot="video-card"
      data-active={started}
      className={cn(
        "crop-marks flex flex-col rounded-card border border-border bg-surface",
        className,
      )}
    >
      <div className="group/video relative aspect-9/16 overflow-hidden rounded-t-card bg-bg">
        <video
          ref={videoRef}
          src={src ?? undefined}
          poster={poster ?? undefined}
          preload="none"
          playsInline
          controls={started}
          aria-label={title}
          onPlay={() => setStarted(true)}
          className="size-full object-cover transition-transform duration-400 ease-out group-hover/video:scale-104 motion-reduce:transform-none"
        />
        {src && !started && (
          <button
            type="button"
            aria-label={`Redă clipul: ${title}`}
            onClick={() => {
              setStarted(true);
              // Rejected when the file fails to load; the native controls stay visible.
              videoRef.current?.play().catch(() => {});
            }}
            className="absolute inset-0 grid place-items-center focus-visible:-outline-offset-4"
          >
            <span className="grid size-14 place-items-center rounded-pill bg-primary text-on-primary transition-transform duration-200 group-hover/video:scale-112 motion-reduce:transform-none">
              <Play aria-hidden className="size-6 translate-x-0.5 fill-current" />
            </span>
          </button>
        )}
        {badge && <div className="pointer-events-none absolute top-3 left-3">{badge}</div>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="line-clamp-2 font-semibold">{title}</h3>
          {subtitle && <p className="line-clamp-2 text-sm text-muted">{subtitle}</p>}
        </div>
        {children && <div className="mt-auto flex flex-col gap-2">{children}</div>}
      </div>
    </div>
  );
}

export { VideoCard };
