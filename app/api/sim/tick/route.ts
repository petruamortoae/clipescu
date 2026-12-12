import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { runTick } from "@/lib/sim/tick";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const secret = z.string().min(1).refine((value) => value.trim().length > 0);

async function authorized(request: Request) {
  const key = secret.safeParse(request.headers.get("x-sim-key"));
  const expected = process.env.SIM_KEY;
  if (key.success && expected?.trim()) {
    const encoder = new TextEncoder();
    const a = encoder.encode(key.data);
    const b = encoder.encode(expected);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub || data.claims.is_anonymous) return false;
  const { data: viewer } = await db.from("profiles").select("role").eq("id", data.claims.sub).maybeSingle();
  return viewer?.role === "group_admin";
}

export async function POST(request: Request) {
  if (process.env.DEMO_MODE !== "true") {
    return Response.json({ error: "Simularea este oprită." }, { status: 403 });
  }
  try {
    if (!await authorized(request)) {
      return Response.json({ error: "Nu ai acces la simulator." }, { status: 403 });
    }
    const updated = await runTick(createAdminClient());
    return Response.json({ updated });
  } catch {
    return Response.json({ error: "Nu am putut actualiza simularea." }, { status: 500 });
  }
}
