"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ExternalLink, Video } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { approvedGlow, MAX_ANIMATED_ITEMS, pageFade, reasonOpen, verdictApproved, verdictBadge, verdictRejected } from "@/lib/motion/presets";
import { ruleLabel } from "@/lib/review/rules";
import type { Campaign, CampaignDetails } from "../data";
import { updateSubmission } from "./actions";
import { UploadForm } from "./upload-form";
import { PAUSED_JOB_MESSAGE, platforms, SLOW_JOB_MESSAGE } from "./workflow";

type Submission = CampaignDetails["submissions"][number];

function ReviewDetails({ row }: { row: Submission }) {
  return (
    <div className="space-y-3">
      {row.status === "rejected" ? (
        <p className="wrap-anywhere text-danger">{row.verdict_reason || "Clipul nu a trecut verificarea."}</p>
      ) : (
        <p className="text-sm text-muted wrap-anywhere">{row.appealed ? "Contestația ta a fost trimisă organizatorului." :
          row.verdict_reason || "Echipa verifică acest clip."}</p>
      )}
      {row.checks.length > 0 && (
        <Table aria-label="Verificarea regulilor" className="text-left max-sm:block [&_td]:px-2 [&_th]:px-2">
          <TableHeader className="max-sm:sr-only">
            <TableRow>
              <TableHead>Regulă</TableHead>
              <TableHead>Rezultat</TableHead>
              <TableHead>Detalii</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="max-sm:block">
            {row.checks.map((check) => (
              <TableRow key={check.rule} className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:py-3 max-sm:[&_td]:py-0">
                <TableCell className="max-sm:font-semibold">{ruleLabel(check)}</TableCell>
                <TableCell className={check.pass === null ? "text-muted" : check.pass ? "text-ok" : "text-danger"}>
                  {check.pass === null ? "Neclar" : check.pass ? "Respectată" : "Încălcată"}
                </TableCell>
                <TableCell className="wrap-anywhere max-sm:col-span-2 max-sm:mt-1 max-sm:text-muted">{check.detail || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

const SOURCE_MS = 8000;

function SubmissionCard({ row, campaignId, unlocked, index, demo }: {
  row: Submission; campaignId: string; unlocked: boolean; index: number; demo: boolean;
}) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const reduced = useReducedMotion();
  const animate = index < MAX_ANIMATED_ITEMS && !reduced;
  // The verdict plays when it arrives, not again on every visit.
  const [last, setLast] = useState({ status: row.status, changed: false });
  if (last.status !== row.status) setLast({ status: row.status, changed: true });
  const { changed } = last;
  const approved = changed && row.status === "approved";
  // The points of this clip fly from its card, for as long as they can still arrive.
  const [source, setSource] = useState(false);
  useEffect(() => {
    if (!approved) return;
    const on = window.setTimeout(() => setSource(true), 0);
    const off = window.setTimeout(() => setSource(false), SOURCE_MS);
    return () => { window.clearTimeout(on); window.clearTimeout(off); setSource(false); };
  }, [approved]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !unlocked) return;
    const url = String(new FormData(event.currentTarget).get("postUrl") ?? "");
    const ids = { campaignId, submissionId: row.id };
    setMessage("");
    start(async () => {
      try {
        const error = await updateSubmission(row.status === "rejected"
          ? { ...ids, action: "appeal" } : { ...ids, action: "post", url });
        if (error) setMessage(error);
      } catch {
        setMessage("Nu am putut confirma schimbarea. Verifică lista și încearcă din nou.");
      }
    });
  }

  return (
    <div className="relative" data-points-source={source || undefined}>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-44">
            <h3 className="font-semibold">
              {platforms[row.platform]}{row.is_original && " · Clip original"}
              {row.created_at && <time className="text-sm font-normal text-muted" dateTime={row.created_at}>
                {" · " + new Date(row.created_at).toLocaleString("ro-RO", {
                  timeZone: "Europe/Bucharest", dateStyle: "medium", timeStyle: "short",
                })}
              </time>}
            </h3>
            <p className="mt-1 wrap-anywhere whitespace-pre-wrap">{row.caption || "Clip fără descriere"}</p>
          </div>
          <motion.span layout={animate ? "position" : undefined} aria-live="polite">
            <motion.span key={row.status} initial={changed ? "hidden" : false} animate="show" className="inline-flex items-center gap-1"
              variants={index < MAX_ANIMATED_ITEMS ? (reduced ? pageFade : verdictBadge) : undefined}>
              {row.status === "approved" && (
                <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  className="text-ok" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path variants={animate ? verdictApproved : undefined} d="m4 12 5 5L20 6" />
                </svg>
              )}
              <motion.span variants={animate && row.status === "rejected" ? verdictRejected : undefined}>
                <StatusBadge status={row.status} />
              </motion.span>
            </motion.span>
          </motion.span>
        </div>
        {(row.paused || row.delayed) && (
          <p role="status" className="text-sm text-warn">{row.paused ? PAUSED_JOB_MESSAGE : SLOW_JOB_MESSAGE}</p>
        )}
        {row.status === "rejected" && (
          <>
            <motion.div className="overflow-hidden" initial={changed ? "hidden" : false} animate="show"
              variants={animate ? reasonOpen : pageFade}>
              <ReviewDetails row={row} />
            </motion.div>
            {unlocked && !row.appealed && (
              <form onSubmit={submit}>
                <Button type="submit" className="min-h-12" variant="secondary" disabled={pending}>
                  {pending ? "Se trimite…" : "Contest decizia"}
                </Button>
              </form>
            )}
          </>
        )}
        {row.status === "human_review" && <ReviewDetails row={row} />}
        {row.status === "approved" && unlocked && (
          <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 space-y-2 text-sm">
              <span>{demo ? "Linkul postării (opțional)" : "Linkul postării"}</span>
              <Input required={!demo} type="url" name="postUrl" placeholder="https://…" className="h-12 text-base" />
            </label>
            <Button type="submit" className="min-h-12" disabled={pending}>
              {pending ? "Se salvează…" : "Am postat"}
            </Button>
          </form>
        )}
        {row.status === "approved" && unlocked && demo && (
          <p className="text-sm text-muted">În demo, postarea e simulată.</p>
        )}
        {row.status === "posted" && row.post_url && /^https?:\/\//i.test(row.post_url) && (
          <a href={row.post_url} target="_blank" rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 text-sm font-medium text-primary hover:underline">
            Vezi postarea <ExternalLink size={16} aria-hidden />
          </a>
        )}
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      </Card>
      {approved && animate && <motion.span aria-hidden initial="hidden" animate="show" variants={approvedGlow}
        className="pointer-events-none absolute inset-0 rounded-card" />}
    </div>
  );
}

export function MyClips({ campaign, details, demo }: { campaign: Campaign; details: CampaignDetails; demo: boolean }) {
  return (
    <div className="space-y-4">
      <UploadForm campaign={campaign} details={details} />
      {details.submissions.length ? (
        <ul className="space-y-4">
          {details.submissions.map((row, index) => (
            <li key={row.id}>
              <SubmissionCard row={row} index={index} campaignId={campaign.id} unlocked={details.status === "accepted"} demo={demo} />
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={Video} title="Nu ai încă niciun clip în această campanie." />}
    </div>
  );
}
