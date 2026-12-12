import type { Metadata } from "next";
import { requireCampaign } from "../../../_lib/access";
import { clipperSummaries } from "../../../_lib/clippers";
import { MembersView } from "./members-view";

export const metadata: Metadata = { title: "Clipperi" };

// P5.4 (shared PRD, section 23.4)
export default async function ClippersPage({ params }: PageProps<"/companie/campanii/[id]/clipperi">) {
  const { id } = await params;
  const { supabase, campaign } = await requireCampaign(id);
  const { data, error } = await supabase
    .from("campaign_members")
    .select("clipper_id, status, note, joined_at")
    .eq("campaign_id", id)
    .in("status", ["requested", "accepted"])
    .order("joined_at");
  if (error) throw new Error(error.message);

  const summaries = new Map(
    (await clipperSummaries(data.map((row) => row.clipper_id))).map((one) => [one.id, one]),
  );
  const members = data.flatMap((row) => {
    const clipper = summaries.get(row.clipper_id);
    return clipper ? [{ ...clipper, requested: row.status === "requested", note: row.note }] : [];
  });
  return (
    <MembersView
      campaignId={campaign.id}
      requiresApproval={campaign.requires_approval}
      members={members}
    />
  );
}
