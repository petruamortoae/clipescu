"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isTrophy } from "@/lib/achievements/catalogue";
import { rows } from "@/lib/points/activity";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireClipper } from "../data";

const MAX_AVATAR = 512 * 1024;
const profileSchema = z.object({
  bio: z.string().trim().max(160),
  featured: z.array(z.string().refine(isTrophy)).max(3),
  avatar: z.enum(["keep", "remove", "new"]),
});

const TYPES = [
  { type: "image/webp", extension: "webp", test: (b: Buffer) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
  { type: "image/jpeg", extension: "jpg", test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: "image/png", extension: "png", test: (b: Buffer) => b.toString("latin1", 1, 4) === "PNG" },
];

/** Section 25.3: picture, bio and up to three featured trophies, only on the own profile. */
export async function saveProfile(form: FormData): Promise<{ error: string | null }> {
  const failed = { error: "Nu am putut salva profilul. Încearcă din nou." };
  const { viewer } = await requireClipper();
  const input = profileSchema.safeParse({ bio: form.get("bio") ?? "", featured: form.getAll("featured"), avatar: form.get("avatar") });
  if (!input.success) return { error: "Descrierea poate avea cel mult 160 de caractere." };
  const { bio, featured, avatar } = input.data;
  const db = createAdminClient();
  const [{ data: profile }, held] = await Promise.all([
    db.from("profiles").select("avatar_url, is_guest").eq("id", viewer.id).single(),
    db.from("clipper_achievements").select("achievement_code").eq("clipper_id", viewer.id).gte("tier", 0),
  ]);
  if (!profile) return failed;
  const owned = new Set(rows(held).map((row) => row.achievement_code));

  let avatar_url = avatar === "remove" ? null : profile.avatar_url;
  if (avatar === "new") {
    if (profile.is_guest) return { error: "Poza e doar pentru conturile cu email." };
    const file = form.get("file");
    if (!(file instanceof File) || file.size > MAX_AVATAR) return { error: "Poza e prea mare." };
    const bytes = Buffer.from(await file.arrayBuffer());
    // The type sent by the browser is not proof. The first bytes are checked.
    const kind = TYPES.find(({ test }) => test(bytes));
    if (!kind) return { error: "Alege o poză JPG, PNG sau WebP." };
    const path = `${viewer.id}/${randomUUID()}.${kind.extension}`;
    const { error } = await db.storage.from("avatars").upload(path, bytes, { contentType: kind.type });
    if (error) return failed;
    avatar_url = db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }
  const { error } = await db.from("profiles").update({
    bio: bio || null, avatar_url, featured_achievements: [...new Set(featured)].filter((code) => owned.has(code)),
  }).eq("id", viewer.id);
  if (error) return failed;
  const old = profile.avatar_url?.split("/avatars/")[1];
  if (old?.startsWith(viewer.id + "/") && !old.includes("..") && avatar_url !== profile.avatar_url) await db.storage.from("avatars").remove([old]);
  revalidatePath("/panou/profil");
  return { error: null };
}
