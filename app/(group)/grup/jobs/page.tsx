import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { requireGroup } from "../_lib/access";
import { JobsTable, type JobRow } from "./jobs-table";

export const metadata: Metadata = { title: "Joburi" };

const LIMIT = 50;
/** The worker looks for work every 2 seconds. */
const WORKER_ASLEEP_MS = 20_000;
/** No job takes this long: the worker stopped in the middle of it. */
const WORKER_GONE_MS = 10 * 60_000;

const ms = (time: string | null) => (time ? Date.parse(time) : null);

// P5.2: the debugging screen during the event.
export default async function JobsPage() {
  const { supabase } = await requireGroup();
  const [latest, queued, running] = await Promise.all([
    supabase.from("jobs").select("*").order("created_at", { ascending: false }).limit(LIMIT),
    supabase.from("jobs").select("created_at").eq("status", "queued"),
    supabase.from("jobs").select("started_at").eq("status", "running"),
  ]);
  if (latest.error) throw new Error(latest.error.message);
  const now = new Date().getTime();
  const jobs: JobRow[] = latest.data.map((job) => {
    const start = ms(job.started_at);
    const end = ms(job.finished_at) ?? (job.status === "running" ? now : null);
    return {
      id: job.id,
      type: job.type,
      status: job.status,
      error: job.error,
      createdAt: job.created_at ?? "",
      seconds: start !== null && end !== null ? Math.max(0, end - start) / 1000 : null,
    };
  });
  const busy = running.data?.some((job) => now - (ms(job.started_at) ?? now) < WORKER_GONE_MS);
  const asleep =
    !busy &&
    (Boolean(running.data?.length) ||
      Boolean(queued.data?.some((job) => now - (ms(job.created_at) ?? now) > WORKER_ASLEEP_MS)));

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader title="Joburi" description={`Ultimele ${LIMIT}, cele mai noi sus. Se actualizează singure.`} />
      {asleep && (
        <p role="status" className="rounded-card border border-warn/40 bg-warn/10 p-4">
          Sunt joburi neterminate, dar nu lucrează nimeni la ele. Pornește worker-ul pe laptop:{" "}
          <code className="font-medium">npm run worker</code>
        </p>
      )}
      <JobsTable jobs={jobs} />
    </main>
  );
}
