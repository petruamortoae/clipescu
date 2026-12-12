// Server only: writes `scores` with the service role.
import { createAdminClient } from "@/lib/supabase/admin";
import { campaignLift, isSuspicious } from "./results";
import { computeScore, type Score } from "./score";

const WEEK_MS = 7 * 24 * 3600_000;
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" });

/** Scores of all clips of a campaign. They depend on each other: the best clip sets the scale. */
async function scoreCampaign(campaignId: string): Promise<Map<string, Score>> {
  const db = createAdminClient();
  const [clips, results] = await Promise.all([
    db
      .from("submissions")
      .select(
        `id, clipper_id, status, first_pass, created_at, flag_cleared_at,
         submission_metrics(views, likes, comments, shares),
         comment_samples(sentiment, mentions_artist, quotes_lyrics)`,
      )
      .eq("campaign_id", campaignId)
      .order("captured_at", { referencedTable: "submission_metrics", ascending: false })
      .limit(2, { referencedTable: "submission_metrics" }),
    db.from("campaign_results").select("day, value, is_baseline").eq("campaign_id", campaignId),
  ]);
  if (clips.error) throw new Error(clips.error.message);
  if (results.error) throw new Error(results.error.message);

  const lift = campaignLift(results.data);
  const posted = clips.data
    .filter(({ status }) => status === "approved" || status === "posted")
    .map((clip) => {
      const last = clip.submission_metrics[0];
      // Views that look bought bring no score.
      const views = last && !isSuspicious(clip.submission_metrics, clip.flag_cleared_at) ? last.views : 0;
      return { ...clip, views, shareRate: views ? last.shares / views : 0 };
    });
  const campaignViews = posted.reduce((sum, { views }) => sum + views, 0);
  const bestViews = Math.max(0, ...posted.map(({ views }) => views));
  const bestShareRate = Math.max(0, ...posted.map(({ shareRate }) => shareRate));

  return new Map(
    posted.map((clip) => {
      const own = clips.data.filter(({ clipper_id }) => clipper_id === clip.clipper_id);
      const reviewed = own.filter(({ first_pass }) => first_pass !== null);
      const days = own.flatMap(({ created_at }) =>
        created_at && Date.now() - Date.parse(created_at) < WEEK_MS
          ? [day.format(new Date(created_at))]
          : [],
      );
      const comments = clip.comment_samples.filter(({ sentiment }) => sentiment);
      const score = computeScore({
        views: clip.views,
        campaignViews,
        bestViews,
        lift: lift && lift.value,
        comments: {
          total: comments.length,
          positive: comments.filter(({ sentiment }) => sentiment === "positive").length,
          aboutArtist: comments.filter((one) => one.mentions_artist || one.quotes_lyrics).length,
        },
        shareRate: clip.shareRate,
        bestShareRate,
        firstPassRate: reviewed.length
          ? reviewed.filter(({ first_pass }) => first_pass).length / reviewed.length
          : 0,
        activeDays: Math.min(7, new Set(days).size),
      });
      return [clip.id, score];
    }),
  );
}

async function save(scores: [string, Score][]): Promise<void> {
  if (scores.length === 0) return;
  const computed_at = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("scores")
    .upsert(scores.map(([submission_id, score]) => ({ submission_id, ...score, computed_at })));
  if (error) throw new Error(error.message);
}

/** The simulator asks for every clip of a campaign at once. They share one load. */
const loads = new Map<string, Promise<Map<string, Score>>>();

/** P4.2. Signature frozen in shared PRD section 21. */
export async function computeScoreForSubmission(submissionId: string): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("submissions")
    .select("campaign_id")
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return;

  const { campaign_id: id } = data;
  let load = loads.get(id);
  if (!load) {
    load = scoreCampaign(id).finally(() => loads.delete(id));
    loads.set(id, load);
  }
  const score = (await load).get(submissionId);
  if (score) await save([[submissionId, score]]);
}

/** All clips of a campaign in one write. */
export async function computeScoresForCampaign(campaignId: string): Promise<void> {
  await save([...(await scoreCampaign(campaignId))]);
}
