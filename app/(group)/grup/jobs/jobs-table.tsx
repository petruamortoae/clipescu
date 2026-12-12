"use client";

import { ListChecks, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { useLiveRefresh } from "@/app/(company)/companie/_lib/use-live-refresh";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { count } from "@/lib/analytics/labels";
import type { Enums } from "@/types/database";
import { retryJob } from "./actions";

export type JobRow = {
  id: string;
  type: Enums<"job_type_t">;
  status: Enums<"job_status_t">;
  error: string | null;
  createdAt: string;
  seconds: number | null;
};

const TYPES: Record<JobRow["type"], string> = {
  transcribe: "Transcriere",
  auto_clip: "Clipuri automate",
  prompt_clip: "Clip la cerere",
  review_submission: "Verificare clip",
  analyze_comments: "Comentarii și brief",
};
const time = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Europe/Bucharest",
});
const duration = (seconds: number) =>
  seconds < 60
    ? `${count(seconds, 1)} s`
    : `${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} s`;

export function JobsTable({ jobs }: { jobs: JobRow[] }) {
  const router = useRouter();
  useLiveRefresh("jobs");
  const open = jobs.some(({ status }) => status === "queued" || status === "running");
  // Running times go on, and a queue that stands still shows the worker hint.
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => router.refresh(), 10_000);
    return () => clearInterval(timer);
  }, [open, router]);

  if (jobs.length === 0) {
    return <EmptyState icon={ListChecks} title="Niciun job încă." description="Apar aici când cineva încarcă un material sau un clip." />;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job</TableHead>
          <TableHead>Stare</TableHead>
          <TableHead>Cerut</TableHead>
          <TableHead className="text-right">Durată</TableHead>
          <TableHead>Eroare</TableHead>
          {/* relative: keeps the hidden text inside the scrolling table, or the page gets wider. */}
          <TableHead className="relative">
            <span className="sr-only">Acțiuni</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => (
          <TableRow key={job.id}>
            <TableCell className="whitespace-nowrap">
              <span className="font-medium">{TYPES[job.type]}</span>{" "}
              <span className="text-muted">{job.id.slice(0, 8)}</span>
            </TableCell>
            <TableCell>
              <StatusBadge status={job.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted tabular-nums">
              {job.createdAt && time.format(new Date(job.createdAt))}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap tabular-nums">
              {job.seconds === null ? "–" : duration(job.seconds)}
            </TableCell>
            <TableCell className="max-w-sm min-w-48 wrap-anywhere text-danger">{job.error}</TableCell>
            <TableCell className="text-right">
              {job.status === "failed" && <RetryButton id={job.id} />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RetryButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const { error } = await retryJob(id).catch(() => ({
            error: "Nu am putut reporni jobul. Verifică conexiunea.",
          }));
          if (error) toast.error(error);
          else router.refresh();
        })
      }
    >
      <RotateCcw aria-hidden />
      Reîncearcă
    </Button>
  );
}
