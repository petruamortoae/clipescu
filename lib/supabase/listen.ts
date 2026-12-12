import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { createClient } from "./client";

/**
 * Subscribes to database changes as the signed-in user and returns the cleanup.
 * A channel that joins before the session is loaded joins as a visitor, and RLS then
 * hides every change from it without an error. `onJoined`: load what changed meanwhile.
 */
export function listen(
  build: (supabase: SupabaseClient<Database>) => RealtimeChannel,
  onJoined?: () => void,
  onLost?: () => void,
): () => void {
  const supabase = createClient();
  let channel: RealtimeChannel | undefined;
  let left = false;
  void supabase.realtime.setAuth().then(() => {
    if (left) return;
    channel = build(supabase).subscribe((status) => {
      if (left) return;
      if (status === "SUBSCRIBED") onJoined?.();
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onLost?.();
    });
  });
  return () => {
    left = true;
    if (channel) void supabase.removeChannel(channel);
  };
}
