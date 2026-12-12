import { z } from "zod";
import { JobError } from "@/lib/ai/errors";
import { getArtistAnalytics, MIN_GROUP } from "@/lib/analytics/aggregate";
import { classifyComments, writeInsights, type Comment } from "@/lib/analytics/brief";
import { computeScoresForCampaign } from "@/lib/score";
import type { Json } from "@/types/database";
import { db, must, write } from "../db";

const PER_CALL = 50;
const PARALLEL = 3;
/** Enough for the themes, and one prompt stays small. */
const MAX_COMMENTS = 300;

const artistPayload = z.object({ artist_slug: z.string().min(1), company_id: z.uuid() });

/** P4.8 and P4.9: labels the new comments, updates the scores, writes the brief. */
export async function handleAnalyzeComments(payload: Json): Promise<void> {
  const { artist_slug, company_id } = artistPayload.parse(payload);
  const campaigns = await must(() =>
    db
      .from("campaigns")
      .select("id, artist_name, track_title")
      .eq("artist_slug", artist_slug)
      .eq("company_id", company_id),
  );
  if (campaigns.length === 0) throw new JobError("Artistul nu are nicio campanie.");
  const ids = campaigns.map(({ id }) => id);

  const comments = await must(() =>
    db
      .from("comment_samples")
      .select("id, body, sentiment, submissions!inner(campaign_id)")
      .in("submissions.campaign_id", ids)
      .order("created_at", { ascending: false })
      .limit(MAX_COMMENTS),
  );
  const fresh: Comment[] = comments.filter(({ sentiment }) => !sentiment);
  const batches = Array.from({ length: Math.ceil(fresh.length / PER_CALL) }, (_, i) =>
    fresh.slice(i * PER_CALL, (i + 1) * PER_CALL),
  );
  const { artist_name, track_title } = campaigns[0];
  const next = async () => {
    for (let batch = batches.shift(); batch; batch = batches.shift()) {
      const labels = await classifyComments(artist_name, track_title, batch);
      // By equal labels, so 50 comments take a few writes instead of 50.
      const same = new Map<string, string[]>();
      for (const { id, ...values } of labels) {
        const key = JSON.stringify(values);
        same.set(key, [...(same.get(key) ?? []), id]);
      }
      for (const [values, members] of same) {
        await write(() =>
          db.from("comment_samples").update(JSON.parse(values)).in("id", members),
        );
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, next));
  console.log(`  ${fresh.length} comments labelled`);
  for (const id of ids) await computeScoresForCampaign(id);

  const data = await getArtistAnalytics(db, artist_slug, company_id);
  if (!data || data.clips < MIN_GROUP) {
    throw new JobError(`Un brief are nevoie de cel puțin ${MIN_GROUP} clipuri postate.`);
  }
  const summary = await writeInsights(data, comments);
  await write(() =>
    db
      .from("artist_insights")
      .upsert({ artist_slug, company_id, summary, generated_at: new Date().toISOString() }),
  );
}
