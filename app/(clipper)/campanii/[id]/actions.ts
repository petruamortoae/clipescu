"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";
import { returnPath, withReturn } from "../../../(auth)/return-path";
import { getViewer, mediaUrl, rowId } from "../data";
import { GUEST_MESSAGE, MAX_PROMPT_LENGTH, VIDEO_HINT, videoExtension } from "./workflow";
import { campaignHour, nextSlot } from "./workflow-server";

async function campaignAccess(campaignId: string) {
  const db = await createClient();
  const viewer = await getViewer(db);
  // A session that ended on the open page: sign in and come back to this campaign.
  if (!viewer) redirect(withReturn("/login", returnPath("/campanii/" + campaignId)));
  if (viewer.role !== "clipper") redirect(homeForRole(viewer.role));

  const [campaign, member, session] = await Promise.all([
    db.from("campaigns").select("id, requires_approval, allows_original, daily_submission_cap")
      .eq("id", campaignId).eq("status", "live").maybeSingle(),
    db.from("campaign_members").select("status")
      .eq("campaign_id", campaignId).eq("clipper_id", viewer.id).maybeSingle(),
    db.auth.getClaims(),
  ]);
  if (campaign.error || !campaign.data || member.error) return null;
  // The token says who is a QR guest: profiles.is_guest is written by the account itself.
  const guest = !!session.data?.claims.is_anonymous;
  return { db, viewer, campaign: campaign.data, member: member.data, guest };
}

const locked = "Trebuie să fii acceptat în această campanie.";
const ended = "Campania s-a încheiat. Nu mai primește înscrieri, clipuri sau contestații.";

/**
 * Only for the message: campaignAccess refuses an ended campaign the same as a missing one.
 * A page left open shows the old actions, so it is refreshed to the final standings.
 */
async function refusal(campaignId: string, other = locked) {
  const db = await createClient();
  const { data } = await db.from("campaigns").select("id").eq("id", campaignId).eq("status", "ended").maybeSingle();
  if (!data) return other;
  revalidatePath("/campanii/" + campaignId);
  return ended;
}

const application = z.object({ campaignId: rowId, note: z.string().trim().optional() });

export async function joinCampaign(
  campaignId: string,
  _previous: string | null,
  form: FormData,
): Promise<string | null> {
  const parsed = application.safeParse({ campaignId, note: form.get("note") ?? undefined });
  if (!parsed.success) return "Nu am putut verifica cererea. Reîncarcă pagina.";
  const access = await campaignAccess(parsed.data.campaignId);
  if (!access) return refusal(parsed.data.campaignId, "Campania nu este disponibilă acum. Încearcă din nou.");
  const { db, campaign, viewer, member } = access;

  // Never update a prior decision, including on double submit or a stale browser tab.
  if (!member) {
    const { error } = await db.from("campaign_members").insert({
      campaign_id: campaign.id,
      clipper_id: viewer.id,
      status: campaign.requires_approval ? "requested" : "accepted",
      note: campaign.requires_approval ? parsed.data.note || null : null,
    });
    if (error && error.code !== "23505") return "Înscrierea nu a reușit. Încearcă din nou.";
  }
  revalidatePath(`/campanii/${campaign.id}`);
  revalidatePath("/campanii");
  return null;
}

const download = z.object({
  campaignId: rowId,
  clipId: rowId,
  version: z.enum(["captioned", "clean"]),
});

export async function requestDownload(input: z.infer<typeof download>) {
  const parsed = download.safeParse(input);
  if (!parsed.success) return null;
  const { campaignId, clipId, version } = parsed.data;
  const access = await campaignAccess(campaignId);
  if (!access || access.member?.status !== "accepted") return null;
  const { data: clip, error } = await access.db.from("library_clips").select("path_captioned, path_clean")
    .eq("campaign_id", campaignId).eq("id", clipId).eq("status", "approved").maybeSingle();
  if (error || !clip) return null;

  const path = version === "captioned" ? clip.path_captioned : clip.path_clean;
  const src = mediaUrl(access.db, "clips", path);
  if (!src) return null;
  const url = new URL(src);
  url.searchParams.set("download", `clipescu-${clipId}-${version === "clean" ? "fara" : "cu"}-efecte.mp4`);
  return url.href;
}

const conflict = "O altă cerere a fost salvată între timp. Verifică lista și încearcă din nou.";
type Access = NonNullable<Awaited<ReturnType<typeof campaignAccess>>>;

async function enqueue(access: Access, type: "prompt_clip" | "review_submission", id: string) {
  const { viewer, campaign } = access;
  const jobId = crypto.randomUUID();
  const prompt = type === "prompt_clip";
  const payload = prompt ? { library_clip_id: id } : { submission_id: id };
  // Service role: the callers checked the membership and the daily limit, RLS cannot.
  const admin = createAdminClient();
  const { error } = await admin.from("jobs").insert({ id: jobId, type, payload });
  if (error) {
    // A lost response can mean a committed insert. Check before compensating.
    const saved = await admin.from("jobs").select("id").eq("id", jobId).maybeSingle();
    if (saved.error) {
      revalidatePath("/campanii/" + campaign.id);
      return "Nu am putut confirma trimiterea. Verifică lista înainte să încerci din nou.";
    }
    if (!saved.data) {
      // Undo only the initial row just inserted by this action. Never remove a reviewed clip.
      const cleanup = prompt
        ? await admin.from("library_clips").delete().eq("id", id).eq("campaign_id", campaign.id)
          .eq("requested_by", viewer.id).eq("origin", "prompt").eq("status", "pending")
        : await admin.from("submissions").delete().eq("id", id).eq("campaign_id", campaign.id)
          .eq("clipper_id", viewer.id).eq("status", "uploaded");
      revalidatePath("/campanii/" + campaign.id);
      return cleanup.error
        ? "Cererea a fost salvată, dar nu a intrat în procesare. Contactează organizatorul."
        : "Cererea nu a intrat în procesare. Încearcă din nou.";
    }
  }
  revalidatePath("/campanii/" + campaign.id);
  return null;
}

const promptRequest = z.object({ campaignId: rowId, prompt: z.string().trim().min(1).max(MAX_PROMPT_LENGTH) });

export async function requestClip(input: z.infer<typeof promptRequest>) {
  const parsed = promptRequest.safeParse(input);
  if (!parsed.success) return `Descrie colajul în cel mult ${MAX_PROMPT_LENGTH} de caractere.`;
  const { campaignId, prompt } = parsed.data;
  const access = await campaignAccess(campaignId);
  if (!access) return refusal(campaignId);
  if (access.member?.status !== "accepted") return locked;
  if (access.guest) return GUEST_MESSAGE;
  const { db, viewer, campaign } = access;
  const [source, slot] = await Promise.all([
    db.from("library_clips").select("source_video_id").eq("campaign_id", campaignId)
      .eq("status", "approved").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    nextSlot(db, campaignId, viewer.id, "prompt_clip", campaign.daily_submission_cap),
  ]);
  if ("error" in slot) return slot.error;
  if (source.error || !source.data) return "Vei putea cere un colaj după ce apare primul material aprobat.";
  // Service role, after the checks above: a direct insert would skip the daily limit.
  const { error } = await createAdminClient().from("library_clips").insert({
    id: slot.id, campaign_id: campaignId, source_video_id: source.data.source_video_id,
    origin: "prompt", requested_by: viewer.id, prompt, status: "pending",
  });
  if (error) return error.code === "23505" ? conflict : "Nu am putut salva cererea. Încearcă din nou.";
  return enqueue(access, "prompt_clip", slot.id);
}

// Check before transferring bytes, then check again just before the actual insert.
export async function checkUpload(campaignId: string) {
  if (!rowId.safeParse(campaignId).success) return locked;
  const access = await campaignAccess(campaignId);
  if (!access) return refusal(campaignId);
  if (access.member?.status !== "accepted") return locked;
  if (access.guest) return GUEST_MESSAGE;
  const slot = await nextSlot(access.db, campaignId, access.viewer.id, "review_submission", access.campaign.daily_submission_cap);
  return "error" in slot ? slot.error : null;
}

const finalVideo = z.object({
  campaignId: rowId, fileId: rowId, extension: z.enum(["mp4", "mov"]),
  caption: z.string().trim().min(1), platform: z.enum(["tiktok", "instagram", "youtube"]),
  libraryClipId: rowId.nullable(), original: z.boolean(),
});

export async function submitVideo(input: z.infer<typeof finalVideo>) {
  const parsed = finalVideo.safeParse(input);
  if (!parsed.success) return "Verifică fișierul, descrierea și platforma.";
  const { campaignId, fileId, extension, caption, platform, original } = parsed.data;
  // An original clip does not start from the library.
  const libraryClipId = original ? null : parsed.data.libraryClipId;
  const access = await campaignAccess(campaignId);
  if (!access) return refusal(campaignId);
  if (access.member?.status !== "accepted") return locked;
  if (access.guest) return GUEST_MESSAGE;
  const { db, viewer, campaign } = access;
  if (original && !campaign.allows_original) return "Campania aceasta nu acceptă clipuri originale.";
  const directory = campaignId + "/" + viewer.id;
  const filename = fileId + "." + extension;
  const path = directory + "/" + filename;
  const [files, library, existing] = await Promise.all([
    db.storage.from("submissions").list(directory, { search: filename }),
    libraryClipId && db.from("library_clips").select("id").eq("id", libraryClipId)
      .eq("campaign_id", campaignId).eq("status", "approved").maybeSingle(),
    db.from("submissions").select("id, status").eq("campaign_id", campaignId).eq("clipper_id", viewer.id)
      .eq("storage_path", path).maybeSingle(),
  ]);
  if (existing.error) return "Nu am putut verifica fișierul. Încearcă din nou.";
  if (existing.data) {
    if (existing.data.status === "uploaded") {
      // Sent before, but the connection may have dropped before its review was queued.
      const queued = await createAdminClient().from("jobs").select("id").eq("type", "review_submission")
        .eq("payload->>submission_id", existing.data.id).limit(1);
      if (queued.error) return "Nu am putut verifica fișierul. Încearcă din nou.";
      if (!queued.data.length) return enqueue(access, "review_submission", existing.data.id);
    }
    revalidatePath("/campanii/" + campaignId);
    return null;
  }
  const metadata = files.data?.find((file) => file.name === filename)?.metadata;
  if (files.error || !metadata || videoExtension(metadata.mimetype, metadata.size) !== extension) return VIDEO_HINT;
  if (library && !library.data) return "Clipul de pornire nu mai este disponibil în această campanie.";

  const slot = await nextSlot(db, campaignId, viewer.id, "review_submission", campaign.daily_submission_cap);
  if ("error" in slot) return slot.error;
  // Service role, after the checks above: a direct insert would skip the daily limit.
  const { error } = await createAdminClient().from("submissions").insert({
    id: slot.id, campaign_id: campaignId, clipper_id: viewer.id, storage_path: path,
    caption, platform, library_clip_id: libraryClipId, is_original: original, status: "uploaded",
  });
  if (error) return error.code === "23505" ? conflict : "Nu am putut salva clipul. Încearcă din nou.";
  return enqueue(access, "review_submission", slot.id);
}

const submissionAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("appeal"), campaignId: rowId, submissionId: rowId }),
  z.object({
    action: z.literal("post"), campaignId: rowId, submissionId: rowId,
    // Empty only in the demo, where the post is simulated.
    url: z.string().trim().pipe(z.union([
      z.literal(""), z.string().regex(/^https?:\/\//i).pipe(z.url({ protocol: /^https?$/ })),
    ])),
  }),
]);

export async function updateSubmission(input: z.infer<typeof submissionAction>) {
  const parsed = submissionAction.safeParse(input);
  if (!parsed.success) return "Introdu un link valid, începând cu https:// sau http://.";
  const { campaignId, submissionId } = parsed.data;
  const access = await campaignAccess(campaignId);
  if (!access) return refusal(campaignId);
  if (access.member?.status !== "accepted") return locked;

  const demo = process.env.DEMO_MODE === "true";
  if (parsed.data.action === "post" && !parsed.data.url && !demo) return "Introdu linkul postării.";

  const table = createAdminClient().from("submissions");
  const now = new Date();
  const mutation = parsed.data.action === "appeal"
    ? table.update({ appealed: true, status: "human_review" }).eq("status", "rejected").eq("appealed", false)
    : table.update({
        post_url: parsed.data.url || null, status: "posted", posted_at: now.toISOString(),
        // The simulator moves the posted clips that are marked as simulated.
        posted_hour: campaignHour(now), is_simulated: demo,
      }).eq("status", "approved");
  const { data, error } = await mutation.eq("id", submissionId).eq("campaign_id", campaignId)
    .eq("clipper_id", access.viewer.id).select("id").maybeSingle();
  revalidatePath("/campanii/" + campaignId);
  if (error || !data) return "Starea clipului nu a putut fi schimbată. Verifică lista și încearcă din nou.";
  return null;
}
