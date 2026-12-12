import { rankIn, rows } from "../points/activity";
import { recomputeBatch } from "../points/batch";
import { eventId } from "../points/events";
import { dayString, impactBonus, median } from "../points/rules";
import { computeScoresForCampaign } from "../score";
import { createAdminClient } from "../supabase/admin";
import { checkAchievements } from "./award";

/** A simulator tick takes under 2 seconds, and it can run in another process. */
const LAST_TICK_MS = 2500;

/**
 * Ends a campaign: impact bonus first, then the final ranks (shared PRD, sections 26.2 and 27.4).
 * Safe to repeat: the bonus has a fixed id, so a run that stopped halfway can be finished.
 * At the end every member gets the trophies of the campaign: Top 10, Podium, Campion.
 */
export async function finalizeCampaign(campaignId: string) {
  const db = createAdminClient();
  const [campaign] = rows(await db.from("campaigns").select("id, title, status").eq("id", campaignId));
  if (!campaign) throw new Error("Campaign not found");
  if (campaign.status !== "live" && campaign.status !== "ended") throw new Error("Campaign is not live");
  // First, so the simulator leaves the numbers alone.
  const { error } = await db.from("campaigns").update({ status: "ended" }).eq("id", campaignId);
  if (error) throw error;
  await new Promise((resolve) => setTimeout(resolve, LAST_TICK_MS));

  const standings = async () => rows(await db.from("clipper_stats")
    .select("clipper_id, campaign_id, display_name, points, verified_views, approved_clips, superfan_score, final_rank")
    .eq("campaign_id", campaignId));
  const awarded = async () => rows(await db.from("point_events").select("clipper_id, points")
    .eq("campaign_id", campaignId).eq("kind", "impact_bonus"));

  let saved = await awarded();
  // The ranks are written last and together, so one rank means that the end is complete.
  const ended = (await standings()).some((row) => row.final_rank !== null);
  if (!ended && !saved.length) {
    const members = await standings();
    await computeScoresForCampaign(campaignId);
    await recomputeBatch(db, members);
    const [stats, clips, events] = await Promise.all([
      standings(),
      db.from("submissions").select("clipper_id, view_points_awarded").eq("campaign_id", campaignId),
      db.from("point_events").select("clipper_id, points").eq("campaign_id", campaignId)
        .in("kind", ["first_pass", "campaign_clip"]),
    ]);
    const scored = stats.filter((row) => row.approved_clips > 0);
    const middle = median(scored.map((row) => row.superfan_score));
    const points = new Map<string, number>();
    const add = (id: string, value: number) => points.set(id, (points.get(id) ?? 0) + value);
    for (const clip of rows(clips)) add(clip.clipper_id, clip.view_points_awarded);
    for (const event of rows(events)) add(event.clipper_id, event.points);
    const bonuses = scored.map(({ clipper_id, superfan_score }) => ({
      clipper_id, points: impactBonus(points.get(clipper_id) ?? 0, superfan_score, middle),
    })).filter((bonus) => bonus.points > 0);
    if (bonuses.length) {
      const day = dayString(new Date());
      const keyOf = (id: string) => "impact:" + campaignId + ":" + id;
      // The dashboard event goes first: the points row is the sign that this step is complete.
      const played = await db.from("clipper_events").upsert(bonuses.map((bonus) => ({
        id: eventId("event:" + keyOf(bonus.clipper_id)), clipper_id: bonus.clipper_id, kind: "points",
        payload: { source: "impact_bonus", points: bonus.points, campaign_id: campaignId },
      })), { ignoreDuplicates: true });
      if (played.error) throw played.error;
      const paid = await db.from("point_events").upsert(bonuses.map((bonus) => ({
        id: eventId(keyOf(bonus.clipper_id)), clipper_id: bonus.clipper_id, campaign_id: campaignId,
        kind: "impact_bonus", points: bonus.points, day,
      })), { ignoreDuplicates: true });
      if (paid.error) throw paid.error;
      saved = await awarded();
    }
  }

  if (!ended) await recomputeBatch(db, saved.map(({ clipper_id }) => ({ clipper_id, campaign_id: campaignId })));
  const final = (await standings()).map((row, _, all) =>
    ({ ...row, final_rank: (ended ? row.final_rank : null) ?? rankIn(all, row.clipper_id) }));
  if (!ended && final.length) {
    const ranked = await db.from("clipper_stats").upsert(final.map(
      ({ clipper_id, campaign_id, display_name, final_rank }) => ({ clipper_id, campaign_id, display_name, final_rank })));
    if (ranked.error) throw ranked.error;
  }
  const unlocked = await checkAchievements(final.map((row) => row.clipper_id), db);
  const bonus = new Map(saved.map((row) => [row.clipper_id, row.points]));
  return { title: campaign.title, ranking: final.sort((a, b) => a.final_rank - b.final_rank)
    .map(({ clipper_id, display_name, points, final_rank }) =>
      ({ name: display_name, points, rank: final_rank, bonus: bonus.get(clipper_id) ?? 0,
        trophies: unlocked.filter((one) => one.clipper_id === clipper_id).map(({ code, tier }) => ({ code, tier })) })) };
}
