"use client";

import { useState, useTransition } from "react";
import { motion } from "motion/react";
import { Clapperboard, Download, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { VideoCard } from "@/components/ui/video-card";
import { clipGenerated, MAX_ANIMATED_ITEMS, unlockedArea } from "@/lib/motion/presets";
import type { CampaignDetails } from "../data";
import { requestDownload } from "./actions";
import { PromptRequest } from "./prompt-request";
import { downloadKey } from "./workflow";

type Clip = CampaignDetails["clips"][number];

function LibraryClip({ clip, campaignId, clipperId, unlocked, index }: {
  clip: Clip;
  campaignId: string;
  clipperId: string | null;
  unlocked: boolean;
  index: number;
}) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const title = clip.title || `Clipul ${index + 1}`;

  function download(version: "captioned" | "clean") {
    if (!unlocked || !clip[version] || pending) return;
    setMessage("");
    start(async () => {
      const url = await requestDownload({ campaignId, clipId: clip.id, version });
      if (!url) return setMessage("Descărcarea nu este disponibilă. Verifică înscrierea și încearcă din nou.");
      try {
        if (clipperId) localStorage.setItem(downloadKey(campaignId, clipperId, clip.id), "1");
      } catch {
        // Private browsing can disable storage. The download still works.
      }
      window.location.assign(url);
    });
  }

  return (
    <motion.li className="min-w-0" initial="hidden" animate="show"
      variants={clip.own && index < MAX_ANIMATED_ITEMS ? clipGenerated : undefined}>
      <VideoCard src={clip.preview} cleanSrc={unlocked && clip.captioned ? clip.cleanPreview : null} poster={clip.poster} title={title} subtitle={clip.hook} className="h-full"
        badge={clip.own ? <Badge variant="primary">Colajul tău</Badge> : undefined}>
        {!clip.preview && <p className="text-sm text-muted">Previzualizarea nu este disponibilă.</p>}
        <motion.div
          key={unlocked ? "open" : "locked"}
          variants={unlocked && index < MAX_ANIMATED_ITEMS ? unlockedArea : undefined}
          initial="hidden" animate="show" className="space-y-2"
        >
          {(["captioned", "clean"] as const).map((version) => {
            const Icon = unlocked ? Download : LockKeyhole;
            return (
              <Button key={version} variant={version === "clean" ? "secondary" : "primary"}
                className="min-h-12 w-full px-2 whitespace-normal"
                disabled={!unlocked || !clip[version] || pending} onClick={() => download(version)}>
                <Icon aria-hidden />
                {version === "clean" && unlocked && !clip.clean
                  ? "Se pregătește versiunea fără efecte…"
                  : version === "captioned" ? "Descarcă cu subtitrări și efecte" : "Descarcă fără subtitrări și efecte"}
              </Button>
            );
          })}
        </motion.div>
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      </VideoCard>
    </motion.li>
  );
}

export function Clips({ campaignId, details, original }: {
  campaignId: string; details: CampaignDetails;
  /** The campaign also takes videos filmed by the clipper. */
  original: boolean;
}) {
  const { clips, clipperId, status } = details;
  return (
    <div className="space-y-5">
      {(clips.length > 0 || !original) && <PromptRequest campaignId={campaignId} details={details} />}
      {clips.length ? (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {clips.map((clip, index) => (
            <LibraryClip key={clip.id} clip={clip} campaignId={campaignId} clipperId={clipperId}
              unlocked={status === "accepted"} index={index} />
          ))}
        </ul>
      ) : original ? (
        <EmptyState icon={Clapperboard} title="Campania acceptă clipuri originale."
          description="Filmează un clip în care se aude piesa și încarcă-l din fila „Clipurile mele”." />
      ) : <EmptyState icon={Clapperboard} title="Biblioteca se pregătește." />}
    </div>
  );
}
