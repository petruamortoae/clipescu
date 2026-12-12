import { computeScoreForSubmission } from "../score";
import { createAdminClient } from "../supabase/admin";
import { rows } from "./activity";
import { recomputeStats } from "./stats";

/** The same reconciliation handles worker retries, manual decisions and later metrics. */
export async function onSubmissionReviewed(submissionId: string): Promise<void> {
  const submission = rows(await createAdminClient().from("submissions")
    .select("clipper_id, campaign_id, status").eq("id", submissionId).single());
  if (!["approved", "posted", "rejected"].includes(submission.status)) return;
  try {
    if (submission.status !== "rejected") await computeScoreForSubmission(submissionId);
  } finally {
    // A scoring failure must not block first-pass points or reverse an appeal twice.
    await recomputeStats(submission.clipper_id, submission.campaign_id);
  }
}
