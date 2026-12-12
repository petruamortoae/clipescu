import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { ClipperBar } from "../../(clipper)/_components/clipper-bar";
import { campaignName, getSession } from "../../(clipper)/campanii/data";
import { Board } from "./board";
import { joinUrlFor } from "./join-url";
import { bestClip, guestIds, leaderboardAwards, publicCampaign, standings } from "./data";

export async function generateMetadata({ params }: PageProps<"/clasament/[code]">): Promise<Metadata> {
  const [{ code }, db] = await Promise.all([params, createClient()]);
  const campaign = await campaignName(db, "code", code);
  return campaign
    ? { title: "Clasament: " + campaign.title, description: "Clasamentul în direct al clipperilor din campania " + campaign.title + "." }
    : { title: "Clasament" };
}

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
  // A QR guest keeps the guest flow. A real account takes part from the campaign page.
  const account = session?.viewer ? !(await session.db.auth.getClaims()).data?.claims.is_anonymous : false;
  const clipper = !screen && viewer?.role === "clipper" ? viewer : null;
  const joinUrl = joinUrlFor(campaign.code, process.env.NEXT_PUBLIC_APP_URL);
  return <>
    {clipper && session && <ClipperBar db={session.db} viewer={clipper} />}
    <Board key={campaign.id} campaign={campaign} initial={initial} guests={guests} awards={awards} winner={winner}
    screen={screen} demo={demo} drive={requestSimulation && viewer?.role === "group_admin"}
    joinUrl={joinUrl} signedIn={account} clipperId={clipper?.id ?? null} />
  </>;
}
