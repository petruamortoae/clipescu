"use client";

import { Check, RotateCcw, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { VideoCard } from "@/components/ui/video-card";
import { clipGenerated } from "@/lib/motion/presets";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { retrySource } from "./actions";
import { loadSources, stageOf, type Clip, type Source } from "./data";
import { UploadPanel } from "./upload-panel";

const STEPS = ["Transcriere", "Momente", "Tăiere"];
/** Realtime does the live part. This catches events lost while the network was down. */
const RESYNC_MS = 15_000;
/** A queued job is normally taken within two seconds. */
const WORKER_LATE_MS = 20_000;

const clock = (seconds: number | null) => {
  const whole = Math.round(Number(seconds ?? 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

type MaterialViewProps = { campaignId: string; initialSources: Source[] };

export function MaterialView({ campaignId, initialSources }: MaterialViewProps) {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [sources, setSources] = useState(initialSources);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await loadSources(supabase, campaignId);
      // Answers can arrive out of order; only the newest request counts.
      if (request === latest.current) setSources(next);
    } catch {
      // Offline for a moment. The next event or resync brings the page up to date.
    }
  }, [supabase, campaignId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Ten clips change within seconds, so events are grouped.
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    const channel = supabase
      .channel(`material-${campaignId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "library_clips", filter: `campaign_id=eq.${campaignId}` },
        soon,
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, soon)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") soon();
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [supabase, campaignId, refresh]);

  const active = sources.some((source) => ["waiting", "working"].includes(stageOf(source).state));
  const wasActive = useRef(active);
  useEffect(() => {
    // The campaign status in the page header changes when the clips are done.
    if (wasActive.current && !active) router.refresh();
    wasActive.current = active;
    if (!active) return;
    const timer = setInterval(refresh, RESYNC_MS);
    return () => clearInterval(timer);
  }, [active, refresh, router]);

  return (
    <>
      <UploadPanel campaignId={campaignId} compact={sources.length > 0} onUploaded={refresh} />
      {sources.map((source, index) => (
        <SourceSection
          key={source.id}
          source={source}
          number={sources.length - index}
          onRetried={refresh}
        />
      ))}
    </>
  );
}

type SourceSectionProps = { source: Source; number: number; onRetried: () => void };

function SourceSection({ source, number, onRetried }: SourceSectionProps) {
  const stage = stageOf(source);
  return (
    <section aria-labelledby={`material-${source.id}`} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`material-${source.id}`} className="text-2xl font-bold tracking-tight">
          Materialul {number}
        </h2>
        {source.duration_s && (
          <p className="text-sm text-muted">{clock(source.duration_s)} minute de filmare</p>
        )}
      </div>

      <div aria-live="polite" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-lg font-semibold">{stage.label}</p>
          <ol className="hidden gap-5 text-sm sm:flex">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className={cn(
                  "flex items-center gap-1.5",
                  index < stage.step ? "text-ok" : index === stage.step ? "text-text" : "text-muted",
                )}
              >
                {index < stage.step && <Check aria-hidden className="size-4" />}
                {step}
              </li>
            ))}
          </ol>
        </div>
        {stage.state !== "done" && <Progress value={stage.percent} aria-label={stage.label} />}
        {stage.state === "waiting" && <Waiting key={source.job?.id} since={source.job?.created_at} />}
        {stage.state === "failed" && <Failed source={source} onRetried={onRetried} />}
      </div>

      {source.clips.length > 0 && (
        <ul
          // One clip plays at a time.
          onPlayCapture={(event) => {
            for (const video of event.currentTarget.querySelectorAll("video")) {
              if (video !== event.target) video.pause();
            }
          }}
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {source.clips.map((clip) => (
            <li key={clip.id} className="flex">
              <ClipCard clip={clip} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Tells a busy worker (one job at a time) from one that does not run at all. */
function Waiting({ since }: { since?: string | null }) {
  const [supabase] = useState(createClient);
  const [reason, setReason] = useState<"soon" | "busy" | "offline">("soon");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const check = async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("id")
        .eq("status", "running")
        .limit(1);
      if (left) return;
      if (!error) setReason(data.length > 0 ? "busy" : "offline");
      timer = setTimeout(check, WORKER_LATE_MS / 2);
    };
    const elapsed = since ? Date.now() - new Date(since).getTime() : 0;
    timer = setTimeout(check, Math.max(0, WORKER_LATE_MS - elapsed));
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [supabase, since]);

  return (
    <p className={cn("text-sm", reason === "offline" ? "text-warn" : "text-muted")}>
      {
        {
          soon: "În coadă. Pornește în câteva secunde.",
          busy: "În coadă. Pornește după filmarea aflată în lucru.",
          offline: "Încă în coadă. Verifică dacă workerul rulează pe laptop: npm run worker.",
        }[reason]
      }
    </p>
  );
}

function Failed({ source, onRetried }: { source: Source; onRetried: () => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-danger/40 bg-danger/10 p-4"
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-3 wrap-anywhere">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        {source.job?.error ?? "Prelucrarea s-a oprit."}
      </p>
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const { error } = await retrySource(source.id).catch(() => ({
              error: "Nu am putut reporni. Verifică conexiunea.",
            }));
            if (error) toast.error(error);
            onRetried();
          })
        }
      >
        <RotateCcw aria-hidden />
        {pending ? "Repornesc" : "Reîncearcă"}
      </Button>
    </div>
  );
}

function ClipCard({ clip }: { clip: Clip }) {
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
      </div>
    );
  }
  return (
    <motion.div variants={clipGenerated} initial="hidden" animate="show" className="flex flex-1">
      <VideoCard
        src={url(clip.path_captioned)}
        poster={url(clip.thumbnail_path)}
        title={clip.title ?? "Clip"}
        className="flex-1"
      >
        <p className="text-sm text-muted">{clip.pick_reason}</p>
        <p className="text-xs tabular-nums text-muted">
          {clock(clip.start_s)} – {clock(clip.end_s)}
        </p>
      </VideoCard>
    </motion.div>
  );
}
