import type { Metadata } from "next";
import { requireCampaign } from "../../../_lib/access";
import { loadLibrary } from "./data";
import { LibraryView } from "./library-view";

export const metadata: Metadata = { title: "Bibliotecă" };

export default async function LibraryPage({
  params,
}: PageProps<"/companie/campanii/[id]/biblioteca">) {
  const { id } = await params;
  const { supabase, campaign } = await requireCampaign(id);
  const clips = await loadLibrary(supabase, campaign.id);

  return <LibraryView campaign={campaign} initialClips={clips} />;
}
