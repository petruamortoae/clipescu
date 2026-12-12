import type { Metadata } from "next";
import { requireCampaign } from "../../../_lib/access";
import { loadSources } from "./data";
import { MaterialView } from "./material-view";

export const metadata: Metadata = { title: "Material" };

export default async function MaterialPage({
  params,
}: PageProps<"/companie/campanii/[id]/material">) {
  const { id } = await params;
  const { supabase, campaign } = await requireCampaign(id);
  const sources = await loadSources(supabase, campaign.id);

  return <MaterialView campaignId={campaign.id} initialSources={sources} />;
}
