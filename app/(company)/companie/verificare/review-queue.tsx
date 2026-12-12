"use client";

import { Check, CircleHelp, ShieldCheck, X } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { VideoCard } from "@/components/ui/video-card";
import { listItem, verdictApproved, verdictRejected } from "@/lib/motion/presets";
import { ruleLabel, type VerdictRow } from "@/lib/review/rules";
import { ClipperLink } from "../_components/clipper-link";
import { useLiveRefresh } from "../_lib/use-live-refresh";
import { resolveSubmission, type Decision } from "./actions";
import type { QueueItem } from "./data";
import { RejectDialog } from "./reject-dialog";

const PLATFORMS = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" };
const time = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Bucharest",
});

type Result = Decision["decision"];

export function ReviewQueue({ queue }: { queue: QueueItem[] }) {
  const router = useRouter();
  // Decided clips leave the queue, but stay on screen with their result.
  const [decided, setDecided] = useState<{ item: QueueItem; result: Result }[]>([]);

  useLiveRefresh("submissions");

  // A rejected clip that the clipper contests comes back: it needs a new decision.
  const done = decided.filter(
    ({ item }) => !queue.some((other) => other.id === item.id && other.appealed !== item.appealed),
  );
  const waiting = queue.filter((item) => !done.some((other) => other.item.id === item.id));
  const items = [...waiting.map((item) => ({ item, result: null })), ...done].sort((a, b) =>
    a.item.createdAt.localeCompare(b.item.createdAt),
  );

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Nimic de verificat."
        description="Când AI-ul are un dubiu sau un clipper contestă o decizie, clipul apare aici singur."
      />
    );
  }
  return (
    <section aria-labelledby="queue" className="flex flex-col gap-5">
      <h2 id="queue" aria-live="polite" className="text-2xl font-bold tracking-tight">
        {waiting.length === 0
          ? "Ai terminat. Nu mai așteaptă niciun clip."
          : waiting.length === 1
            ? "Un clip te așteaptă"
            : `${waiting.length}${waiting.length < 20 ? "" : " de"} clipuri te așteaptă`}
      </h2>
      <ul
        className="flex flex-col gap-6"
        onPlayCapture={(event) => {
          for (const video of document.querySelectorAll("video")) {
            if (video !== event.target) video.pause();
          }
        }}
      >
        {items.map(({ item, result }) => (
          <ReviewCard
            key={`${item.id} ${item.appealed}`}
            item={item}
            result={result}
            onDecided={(next) => {
              setDecided((all) => [
                ...all.filter((other) => other.item.id !== item.id),
                { item, result: next },
              ]);
              router.refresh();
            }}
          />
        ))}
      </ul>
    </section>
  );
}

type ReviewCardProps = {
  item: QueueItem;
  result: Result | null;
  onDecided: (result: Result) => void;
};

function ReviewCard({ item, result, onDecided }: ReviewCardProps) {
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  // Every refresh signs a new URL, which would restart a playing video.
  const [src] = useState(item.videoUrl);

  function send(decision: Decision) {
    startTransition(async () => {
      const { error } = await resolveSubmission(decision).catch(() => ({
        error: "Nu am putut salva decizia. Verifică conexiunea.",
      }));
      if (error) {
        toast.error(error);
        return;
      }
      setRejecting(false);
      onDecided(decision.decision);
    });
  }

  return (
    <motion.li
      variants={listItem}
      initial="hidden"
      animate="show"
      className="grid gap-6 rounded-card border border-border bg-surface p-5 md:grid-cols-[15rem_1fr]"
    >
      <VideoCard
        src={src}
        poster={item.posterUrl}
        title={item.clipper}
        subtitle={`${PLATFORMS[item.platform]}${item.original ? ", clip original" : ""}, ${time.format(new Date(item.createdAt))}`}
        className="w-full max-w-60 justify-self-center"
      />
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3">
            <h3 className="text-lg font-semibold">{item.campaign}</h3>
            <ClipperLink id={item.clipperId} name={item.clipper} />
          </div>
          {result ? (
            <ResultBadge result={result} />
          ) : (
            <Badge variant={item.appealed ? "warn" : "accent"}>
              {item.appealed ? "Contestat de clipper" : "AI-ul are un dubiu"}
            </Badge>
          )}
        </div>
        <p className="whitespace-pre-line wrap-anywhere">
          {item.caption || <span className="text-muted">Fără descriere.</span>}
        </p>
        <ul aria-label="Verdictul AI" className="flex flex-col divide-y divide-border border-y border-border">
          {item.verdict.map((row) => (
            <VerdictLine key={row.rule} row={row} />
          ))}
        </ul>
        {!result && (
          <div className="mt-auto flex flex-wrap gap-3">
            <Button
              disabled={pending}
              onClick={() => send({ submissionId: item.id, decision: "approved" })}
            >
              <Check aria-hidden />
              Aprobă
            </Button>
            <Button variant="secondary" disabled={pending} onClick={() => setRejecting(true)}>
              <X aria-hidden />
              Respinge
            </Button>
          </div>
        )}
      </div>
      <RejectDialog
        open={rejecting}
        onOpenChange={setRejecting}
        verdict={item.verdict}
        pending={pending}
        onReject={(rule, reason) =>
          send({ submissionId: item.id, decision: "rejected", rule, reason })
        }
      />
    </motion.li>
  );
}

function VerdictLine({ row }: { row: VerdictRow }) {
  const [Icon, color, label] =
    row.pass === null
      ? ([CircleHelp, "text-warn", "Neclar"] as const)
      : row.pass
        ? ([Check, "text-ok", "Trece"] as const)
        : ([X, "text-danger", "Nu trece"] as const);
  return (
    <li className="grid grid-cols-[1.25rem_1fr] gap-x-3 py-2.5 text-sm sm:grid-cols-[1.25rem_12rem_1fr]">
      <Icon aria-label={label} className={`size-5 ${color}`} />
      <span className="font-medium">{ruleLabel(row)}</span>
      <span className={`col-start-2 wrap-anywhere sm:col-start-3 ${row.pass ? "text-muted" : ""}`}>
        {row.detail}
      </span>
    </li>
  );
}

function ResultBadge({ result }: { result: Result }) {
  if (result === "rejected") {
    return (
      <motion.span variants={verdictRejected} initial="hidden" animate="show">
        <StatusBadge status="rejected" />
      </motion.span>
    );
  }
  return (
    <StatusBadge status="approved">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
        <motion.path
          d="M5 13l4 4L19 7"
          strokeLinecap="round"
          strokeLinejoin="round"
          variants={verdictApproved}
          initial="hidden"
          animate="show"
        />
      </svg>
      Aprobat
    </StatusBadge>
  );
}
