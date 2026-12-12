import type { Metadata } from "next";
import { requireCampaign } from "../../../_lib/access";
import { endUnfinished, loadLibrary } from "./data";
import { LibraryView } from "./library-view";

export const metadata: Metadata = { title: "Bibliotecă" };

export default async function LibraryPage({
  params,
}: PageProps<"/companie/campanii/[id]/biblioteca">) {
  const { id } = await params;
  const { supabase, campaign } = await requireCampaign(id);
  const [clips, unfinished] = await Promise.all([
    loadLibrary(supabase, campaign.id),
    campaign.status === "ended" && endUnfinished(supabase, campaign.id),
  ]);

  return <LibraryView campaign={campaign} initialClips={clips} unfinished={unfinished} />;
}
