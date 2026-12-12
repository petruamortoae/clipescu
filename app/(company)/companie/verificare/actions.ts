"use server";

import { z } from "zod";
import { onSubmissionReviewed } from "@/lib/points/hooks";
import { parseVerdict, RULES } from "@/lib/review/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "../_lib/access";

const FAILED = "Nu am putut salva decizia. Încearcă din nou.";

const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ submissionId: z.uuid(), decision: z.literal("approved") }),
  z.object({
    submissionId: z.uuid(),
    decision: z.literal("rejected"),
    rule: z.enum(RULES),
    reason: z.string().trim().min(10, "Scrie motivul în câteva cuvinte.").max(300, "Motivul e prea lung."),
  }),
]);
export type Decision = z.infer<typeof decisionSchema>;

/** P3.5: a person decides. RLS lets a company read only the clips of its own campaigns. */
export async function resolveSubmission(input: Decision): Promise<{ error: string | null }> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const decision = parsed.data;
  const { supabase } = await requireStaff();

  const { data: submission, error } = await supabase
    .from("submissions")
    .select("id, status, verdict, appealed, first_pass")
    .eq("id", decision.submissionId)
    .maybeSingle();
  if (error || !submission) return { error: FAILED };

  // The same answer again only repeats the points, which never count twice.
  if (submission.status !== decision.decision) {
    if (submission.status !== "human_review") return { error: "Clipul a primit deja o decizie." };
    const rows = parseVerdict(submission.verdict);
    const result =
      decision.decision === "approved"
        ? {
            verdict: rows.map((row) =>
              row.pass ? row : { ...row, pass: true, detail: "Acceptat de echipă." },
            ),
            verdict_reason: "Echipa a aprobat clipul. Îl poți posta.",
            // A contested clip was rejected before.
            first_pass: !submission.appealed && submission.first_pass !== false,
          }
        : {
            verdict: rows.map((row) =>
              row.rule === decision.rule ? { ...row, pass: false, detail: decision.reason } : row,
            ),
            verdict_reason: decision.reason,
            first_pass: false,
          };
    // Service role: the read above proves the owner, and a company only reads this table.
    const { data: saved, error: failure } = await createAdminClient()
      .from("submissions")
      .update({ ...result, status: decision.decision })
      .eq("id", submission.id)
      .eq("status", "human_review")
      .select("id");
    if (failure || saved.length === 0) return { error: FAILED };
  }

  try {
    await onSubmissionReviewed(submission.id);
  } catch (reason) {
    console.error("onSubmissionReviewed failed:", reason);
    return { error: "Decizia e salvată, dar punctele nu. Apasă încă o dată." };
  }
  return { error: null };
}
