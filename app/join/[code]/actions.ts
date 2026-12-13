"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { displayName } from "@/app/(auth)/display-name";
import { eventId } from "@/lib/points/events";
import { recomputeBatch } from "@/lib/points/batch";
import { clipSegments, totalLength } from "@/lib/video/segments";

const join = z.object({
  campaignId: z.uuid(),
  // Counted in characters, like the database does: a one-emoji name must stop here.
  nickname: displayName(20),
});
const post = z.object({ campaignId: z.uuid(), clipId: z.uuid() });
const unavailable = "Această campanie nu este deschisă participării prin QR.";

async function guestAccess(campaignId: string) {
  const db = await createClient();
  const { data: session } = await db.auth.getClaims();
  if (session?.claims.is_anonymous !== true || !session.claims.sub) return null;
  const id = session.claims.sub;
  const [campaign, profile, member] = await Promise.all([
    db.from("campaigns").select("id").eq("id", campaignId).eq("status", "live")
      .eq("requires_approval", false).maybeSingle(),
    db.from("profiles").select("display_name, is_guest, role").eq("id", id).maybeSingle(),
    db.from("campaign_members").select("status").eq("clipper_id", id).eq("campaign_id", campaignId).maybeSingle(),
  ]);
  if (!campaign.data || profile.error || member.error) return null;
  if (profile.data && (!profile.data.is_guest || profile.data.role !== "clipper")) return null;
  if (member.data && member.data.status !== "accepted") return null;
  return { db, id, profile: profile.data, joined: !!member.data };
}

export async function joinAsGuest(input: z.infer<typeof join>) {
  const parsed = join.safeParse(input);
  if (!parsed.success) return { error: "Alege un pseudonim de la 2 la 20 de caractere." } as const;
  const { campaignId, nickname } = parsed.data;
  const access = await guestAccess(campaignId);
  if (!access) return { error: unavailable } as const;
  const { db, id, profile, joined } = access;
  if (!profile) {
    const { error } = await db.from("profiles").insert({
      id, role: "clipper", is_guest: true, display_name: nickname,
    });
    if (error && error.code !== "23505") return { error: "Nu am putut salva pseudonimul. Încearcă din nou." } as const;
  }
  if (!joined) {
    const { error } = await db.from("campaign_members").insert({
      campaign_id: campaignId, clipper_id: id, status: "accepted",
    });
    if (error && error.code !== "23505") return { error: "Înscrierea nu a reușit. Încearcă din nou." } as const;
  }
  const confirmed = await guestAccess(campaignId);
  if (!confirmed?.profile || !confirmed.joined) return { error: unavailable } as const;
  return { id, name: confirmed.profile.display_name } as const;
}

export async function postAsGuest(input: z.infer<typeof post>) {
  const parsed = post.safeParse(input);
  if (!parsed.success) return "Alege un clip din această campanie.";
  const { campaignId, clipId } = parsed.data;
  const [access, { data: clip }] = await Promise.all([
    guestAccess(campaignId),
    (await createClient()).from("library_clips")
      .select("id, title, moment_type, hook_type, start_s, end_s, segments, path_clean, path_captioned")
      .eq("id", clipId).eq("campaign_id", campaignId).eq("status", "approved").maybeSingle(),
  ]);
  if (!access) return unavailable;
  // The demo was reset while this phone was choosing a clip.
  if (!access.profile || !access.joined) return "rejoin";
  const { id } = access;
  if (!clip || !(clip.path_captioned || clip.path_clean)) return "Clipul nu mai este disponibil. Alege altul.";

  // A phone can retry a dropped response without joining the ranking twice.
  const submissionId = eventId("guest:" + campaignId + ":" + id);
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Bucharest", hour: "2-digit", hourCycle: "h23",
  }).format(now));
  const duration = Math.round(totalLength(clipSegments(clip)));
  // Service role, after the checks above. The id allows one post per guest and campaign,
  // which a direct insert by the guest would not keep.
  const admin = createAdminClient();
  const { error } = await admin.from("submissions").insert({
    id: submissionId, campaign_id: campaignId, clipper_id: id, library_clip_id: clip.id,
    status: "posted", first_pass: true, is_simulated: true, guest_post: true, storage_path: null, caption: clip.title,
    platform: "tiktok", posted_at: now.toISOString(), posted_hour: hour,
    moment_type: clip.moment_type, hook_type: clip.hook_type, length_s: duration > 0 ? duration : null,
  });
  if (error && error.code !== "23505") return "Nu am putut înregistra postarea. Încearcă din nou.";
  let postedAt = now.toISOString();
  if (error) {
    // Posted before. The simulator may have moved it since, so the zero keeps its first date.
    const { data: saved } = await admin.from("submissions").select("created_at").eq("id", submissionId).maybeSingle();
    if (!saved?.created_at) return "Nu am putut confirma postarea.";
    postedAt = saved.created_at;
  }
  // Everyone in the room posts at once. The batch needs fewer round trips than recomputeStats,
  // and no views yet means it does not have to wait for the first reading.
  const [first, ranked] = await Promise.all([
    admin.from("submission_metrics").upsert({
      id: eventId("initial:" + submissionId), submission_id: submissionId, captured_at: postedAt,
      views: 0, likes: 0, comments: 0, shares: 0, saves: 0, is_simulated: true,
    }, { ignoreDuplicates: true }),
    recomputeBatch(admin, [{ clipper_id: id, campaign_id: campaignId }]).then(() => true, () => false),
  ]);
  return first.error || !ranked ? "Postarea a fost salvată. Apasă din nou pentru a porni clasamentul." : null;
}
