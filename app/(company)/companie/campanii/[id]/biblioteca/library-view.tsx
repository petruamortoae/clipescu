"use client";

import { Check, EyeOff, Film } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { verdictApproved } from "@/lib/motion/presets";
import { ClipGrid, ClipTile } from "../_components/clip-grid";
import { useLiveClips } from "../_components/use-live-clips";
import { approveAll, setClipStatus } from "./actions";
import { loadLibrary, type LibraryClip } from "./data";
import { LaunchPanel, type Campaign } from "./launch-panel";

const isCutting = (clip: LibraryClip) => ["pending", "processing"].includes(clip.status);
const anyCutting = (clips: LibraryClip[]) => clips.some(isCutting);

type LibraryViewProps = {
  campaign: Campaign;
  initialClips: LibraryClip[];
  /** An ended campaign whose end stopped halfway: no final rank was written. */
  unfinished: boolean;
};

export function LibraryView({ campaign, initialClips, unfinished }: LibraryViewProps) {
  const router = useRouter();
  const {
    data: clips,
    active,
    refresh,
    patch,
  } = useLiveClips(campaign.id, initialClips, loadLibrary, anyCutting);

  const isDraft = campaign.status === "draft";
  useEffect(() => {
    if (!isDraft || active) return;
    // The worker moves the campaign out of "draft" just after its last clip. The
    // status in the header comes from the server.
    const timer = setTimeout(() => router.refresh(), 2000);
    return () => clearTimeout(timer);
  }, [isDraft, active, router]);

  const [pending, startTransition] = useTransition();

  const auto = clips.filter((clip) => clip.origin === "auto");
  const requested = clips.filter((clip) => clip.origin === "prompt");
  const approved = clips.filter((clip) => clip.status === "approved").length;
  const autoApproved = auto.filter((clip) => clip.status === "approved").length;
  const waiting = clips.filter((clip) => clip.status === "ready").length;

  function decided(id: string, status: Decision) {
    patch((all) => all.map((clip) => (clip.id === id ? { ...clip, status } : clip)));
    void refresh();
  }

  return (
    <>
      {(campaign.status !== "ended" || unfinished) && <LaunchPanel campaign={campaign} approved={approved} />}

      {clips.length === 0 && (
        <EmptyState
          icon={Film}
          title="Biblioteca e goală."
          description={campaign.allows_original
            ? "Poți lansa și fără filmare: clipperii trimit clipuri originale. Dacă încarci una, clipurile apar aici singure."
            : "Încarcă o filmare, iar clipurile apar aici singure."}
          action={
            <Button asChild>
              <Link href={`/companie/campanii/${campaign.id}/material`}>Încarcă material</Link>
            </Button>
          }
        />
      )}

      {requested.length > 0 && (
        <section aria-labelledby="requested" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="requested" className="text-2xl font-bold tracking-tight">
              Cerute de clipperi
            </h2>
            <p className="text-muted">Se aprobă singure. Le poți ascunde oricând.</p>
          </div>
          <ClipGrid className="lg:grid-cols-4">
            {requested.map((clip) => (
              <LibraryItem key={clip.id} clip={clip} onDecided={decided} />
            ))}
          </ClipGrid>
        </section>
      )}

      {auto.length > 0 && (
        <section aria-labelledby="library" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="library" className="text-2xl font-bold tracking-tight">
                Clipurile tale
              </h2>
              <p aria-live="polite" className="text-muted">
                {autoApproved} din {auto.length} aprobate
              </p>
            </div>
            {waiting > 0 && (
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const { error } = await approveAll(campaign.id).catch(() => ({
                      error: "Nu am putut aproba clipurile. Verifică conexiunea.",
                    }));
                    if (error) toast.error(error);
                    else {
                      patch((all) =>
                        all.map((clip) =>
                          clip.status === "ready" ? { ...clip, status: "approved" } : clip,
                        ),
                      );
                    }
                    void refresh();
                  })
                }
              >
                <Check aria-hidden />
                {pending ? "Aprob" : "Aprobă toate"}
              </Button>
            )}
          </div>
          <ClipGrid className="lg:grid-cols-4">
            {auto.map((clip) => (
              <LibraryItem key={clip.id} clip={clip} onDecided={decided} />
            ))}
          </ClipGrid>
        </section>
      )}
    </>
  );
}

type LibraryItemProps = {
  clip: LibraryClip;
  onDecided: (id: string, status: Decision) => void;
};
type Decision = "approved" | "hidden";

function LibraryItem({ clip, onDecided }: LibraryItemProps) {
  const [target, setTarget] = useState<Decision | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(status: Decision) {
    setTarget(status);
    startTransition(async () => {
      const { error } = await setClipStatus({ clipId: clip.id, status }).catch(() => ({
        error: "Nu am putut salva. Verifică conexiunea.",
      }));
      if (error) toast.error(error);
      else onDecided(clip.id, status);
    });
  }

  // The card answers at once; the saved status follows.
  const status = pending && target ? target : clip.status;
  return (
    <li className="flex">
      <ClipTile
        clip={clip}
        showHook
        badge={<ClipBadge key={status} status={status} />}
        className={status === "hidden" ? "opacity-50 transition-opacity focus-within:opacity-100 hover:opacity-100" : "transition-opacity"}
      >
        {clip.prompt && (
          <p className="line-clamp-3 text-sm wrap-anywhere">
            <span className="text-muted">Cererea: </span>„{clip.prompt}”
          </p>
        )}
        {clip.path_captioned && (
          <div className="flex flex-wrap gap-2 pt-1">
            {status !== "approved" && (
              <Button className="flex-1 px-3" disabled={pending} onClick={() => decide("approved")}>
                <Check aria-hidden />
                Aprobă
              </Button>
            )}
            {status !== "hidden" && (
              <Button
                variant="secondary"
                className="flex-1 px-3"
                disabled={pending}
                onClick={() => decide("hidden")}
              >
                <EyeOff aria-hidden />
                Ascunde
              </Button>
            )}
          </div>
        )}
      </ClipTile>
    </li>
  );
}

function ClipBadge({ status }: { status: LibraryClip["status"] }) {
  if (status === "ready") return <Badge className="bg-warn text-bg">De aprobat</Badge>;
  if (status !== "approved") return <StatusBadge status={status} />;
  return (
    <Badge className="bg-ok text-bg">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
        <motion.path
          d="M5 13l4 4L19 7"
          strokeLinecap="round"
          strokeLinejoin="round"
          variants={verdictApproved}
          initial="hidden"
          animate="show"
        />
      </svg>
      Aprobat
    </Badge>
  );
}
