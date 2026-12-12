import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { rows } from "@/lib/points/activity";
import { eventId } from "@/lib/points/events";
import { createClient } from "@/lib/supabase/server";
import { campaignName, mediaUrl } from "../../(clipper)/campanii/data";
import { publicCampaign, standings } from "../../clasament/[code]/data";
import { Guest } from "./guest";

export async function generateMetadata({ params }: PageProps<"/join/[code]">): Promise<Metadata> {
  const [{ code }, db] = await Promise.all([params, createClient()]);
  const campaign = await campaignName(db, "code", code);
  return { title: campaign ? "Intră în campania " + campaign.title : "Intră în campanie" };
}

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const db = await createClient();
  const campaign = await publicCampaign(db, code);
  const { data: session } = await db.auth.getClaims();
  const signedIn = !!session?.claims.sub && !session.claims.is_anonymous;
  const locked = campaign.status !== "live" || campaign.requires_approval || signedIn;
  const id = session?.claims.is_anonymous ? session.claims.sub : null;
  const [profile, membership, library, metric] = await Promise.all([
    id && !locked ? db.from("profiles").select("display_name").eq("id", id).eq("is_guest", true).maybeSingle() : null,
    id && !locked ? db.from("campaign_members").select("status").eq("campaign_id", campaign.id)
      .eq("clipper_id", id).maybeSingle() : null,
    !locked ? db.from("library_clips").select("id, title, thumbnail_path, path_clean, path_captioned")
      .eq("campaign_id", campaign.id).eq("status", "approved").order("created_at", { ascending: false }) : null,
    id && !locked ? db.from("submission_metrics").select("id")
      .eq("submission_id", eventId("guest:" + campaign.id + ":" + id)).limit(1).maybeSingle() : null,
  ]);
  if (profile?.error || membership?.error || metric?.error) throw new Error("Nu am putut citi datele înscrierii.");
  const clips = library ? rows(library).flatMap((row, i) => {
    const src = mediaUrl(db, "clips", row.path_captioned || row.path_clean);
    return src ? [{ id: row.id, title: row.title || "Clipul " + (i + 1), src,
      poster: mediaUrl(db, "clips", row.thumbnail_path) }] : [];
  }) : [];
  const identity = id && profile?.data ? { id, name: profile.data.display_name } : null;
  const posted = !!metric?.data;
  const ended = campaign.status !== "live";
  return (
    <main className="mx-auto w-full max-w-md space-y-5 px-4 py-6">
      <div className="flex items-center justify-between text-sm font-bold">
        <Link href="/">Clipescu</Link><span className="text-primary">{campaign.code}</span>
      </div>
      <h1 className="text-3xl leading-tight font-bold wrap-anywhere">{campaign.title}</h1>
      {locked ? (
        <EmptyState icon={LockKeyhole} title={ended ? "Campania s-a încheiat." :
          campaign.requires_approval ? "Participarea necesită aprobare." : "Ești deja autentificat."}
          description={signedIn && !ended ? "Poți continua cu propriul cont sau poți deschide linkul într-o fereastră privată pentru a participa ca invitat." : undefined}
          action={<Button asChild><Link href={ended ? "/clasament/" + campaign.code : "/campanii/" + campaign.id}>
            {ended ? "Vezi clasamentul" : "Vezi campania"}
          </Link></Button>} />
      ) : (
        <Guest key={campaign.id} campaign={campaign} clips={clips} identity={identity}
          joined={membership?.data?.status === "accepted"} posted={posted}
          initial={posted ? await standings(db, campaign.id) : []} />
      )}
    </main>
  );
}
