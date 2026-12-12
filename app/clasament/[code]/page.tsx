import { createClient } from "@/lib/supabase/server";
import { ClipperBar } from "../../(clipper)/_components/clipper-bar";
import { getSession } from "../../(clipper)/campanii/data";
import { Board } from "./board";
import { joinUrlFor } from "./join-url";
import { bestClip, guestIds, leaderboardAwards, publicCampaign, standings } from "./data";

export const metadata = { title: "Clasament" };

export default async function LeaderboardPage({ params, searchParams }: PageProps<"/clasament/[code]">) {
  const [{ code }, query, db] = await Promise.all([params, searchParams, createClient()]);
  const campaign = await publicCampaign(db, code);
  const screen = query.ecran === "1";
  const demo = process.env.DEMO_MODE === "true";
  const requestSimulation = screen && query.sim === "1" && campaign.status === "live" && demo;
  const [initial, session, winner] = await Promise.all([
    standings(db, campaign.id),
    // The big screen belongs to the room, so it shows nobody's own rewards.
    requestSimulation || !screen ? getSession() : null,
    screen ? null : bestClip(db, campaign.id),
  ]);
  const ids = initial.map((r) => r.clipper_id);
  const [awards, guests] = await Promise.all([leaderboardAwards(db, ids), screen ? guestIds(ids) : []]);
  const viewer = session?.viewer;
  const clipper = !screen && viewer?.role === "clipper" ? viewer : null;
  const joinUrl = joinUrlFor(campaign.code, process.env.NEXT_PUBLIC_APP_URL);
  return <>
    {clipper && session && <ClipperBar db={session.db} viewer={clipper} />}
    <Board key={campaign.id} campaign={campaign} initial={initial} guests={guests} awards={awards} winner={winner}
    screen={screen} demo={demo} drive={requestSimulation && viewer?.role === "group_admin"}
    joinUrl={joinUrl} clipperId={clipper?.id ?? null} />
  </>;
}
