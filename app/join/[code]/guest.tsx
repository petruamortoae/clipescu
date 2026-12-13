"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowRight, Film, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { createClient } from "@/lib/supabase/client";
import { listen } from "@/lib/supabase/listen";
import type { Entry } from "@/lib/sim/compare";
import { useRankToast } from "@/lib/sim/rank-toast";
import { useRanking } from "@/lib/sim/ranking";
import { returnPath, withReturn } from "../../(auth)/return-path";
import type { PublicCampaign } from "../../clasament/[code]/data";
import { joinAsGuest, postAsGuest } from "./actions";

type Identity = { id: string; name: string };
type Clip = { id: string; title: string; src: string; poster: string | null };
type Props = {
  campaign: PublicCampaign; clips: Clip[]; identity: Identity | null;
  joined: boolean; posted: boolean; initial: Entry[];
};

function MyRanking({ campaign, guest, initial }: { campaign: PublicCampaign; guest: Identity; initial: Entry[] }) {
  const { entries, connected } = useRanking(campaign.id, initial);
  useRankToast(entries, guest.id);
  const position = entries.findIndex((entry) => entry.clipper_id === guest.id);
  const mine = entries[position];
  const ranked = !!mine;
  const wasRanked = useRef(ranked);
  useEffect(() => {
    // The demo was reset: start again from the nickname.
    if (wasRanked.current && !ranked) window.location.reload();
    wasRanked.current = ranked;
  }, [ranked]);
  const largeTotal = Math.max(mine?.verified_views ?? 0, Math.abs(mine?.points ?? 0)) >= 1_000_000;

  return (
    <div className="space-y-4">
      <Card className="items-center gap-3 text-center">
        <Trophy aria-hidden className="size-10 text-primary" />
        <h2 className="text-xl font-bold wrap-anywhere">{guest.name}</h2>
        <p aria-live="polite" className="text-4xl font-bold text-primary tabular-nums">
          {mine ? <>Locul <CountUp value={position + 1} /></> : "Se calculează locul…"}
        </p>
        <Badge variant={connected ? "ok" : "neutral"}>{connected ? "În direct" : "Actualizare periodică"}</Badge>
      </Card>
      <div className={largeTotal ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3"}>
        <StatTile label="Vizualizări" value={mine?.verified_views ?? 0} />
        <StatTile label="Puncte" value={mine?.points ?? 0} />
      </div>
      <p className="text-center text-sm text-muted">Postare și vizualizări simulate. Locul tău se actualizează automat.</p>
      <Card className="gap-3">
        <h3 className="text-lg font-semibold">Fă-ți cont și păstrezi punctele</h3>
        <p className="text-sm text-muted">
          Acum ești invitat și joci doar pe puncte. Cu un e-mail și o parolă rămâi {guest.name}, cu aceleași puncte
          și același loc, și poți câștiga bani cu clipurile pe care le editezi și le postezi tu.
        </p>
        <Button className="min-h-12 w-full" asChild>
          <Link href={withReturn("/inregistrare", returnPath("/panou"))}>Fă-ți cont <ArrowRight aria-hidden /></Link>
        </Button>
      </Card>
      <Button variant="secondary" className="min-h-12 w-full" asChild>
        <Link href={"/clasament/" + campaign.code}>Vezi clasamentul <ArrowRight aria-hidden /></Link>
      </Button>
    </div>
  );
}

export function Guest({ campaign, clips, identity, joined, posted, initial }: Props) {
  const [guest, setGuest] = useState(joined ? identity : null);
  const [finished, setFinished] = useState(posted);
  const [selected, setSelected] = useState(clips[0]?.id ?? "");
  const [watched, setWatched] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const clip = clips.find((item) => item.id === selected) ?? clips[0];

  useEffect(() => {
    if (!guest || finished) return;
    const refresh = () => router.refresh();
    const leave = listen((db) => db.channel("library:" + campaign.id)
      .on("postgres_changes", {
        schema: "public", table: "library_clips", event: "*", filter: "campaign_id=eq." + campaign.id,
      }, refresh), refresh);
    const timer = !clips.length ? window.setInterval(refresh, 10000) : undefined;
    return () => { window.clearInterval(timer); leave(); };
  }, [guest, finished, campaign.id, clips.length, router]);

  function enter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const nickname = (identity?.name ?? String(new FormData(event.currentTarget).get("nickname") ?? "")).trim();
    // In characters, as the server counts: a refused name must not create the guest account.
    const length = [...nickname].length;
    if (length < 2 || length > 20) return setMessage("Alege un pseudonim de la 2 la 20 de caractere.");
    setMessage("");
    start(async () => {
      try {
        const db = createClient();
        const { data, error } = await db.auth.getSession();
        if (error) return setMessage("Nu am putut verifica sesiunea. Reîncarcă pagina.");
        if (!data.session) {
          const result = await db.auth.signInAnonymously({ options: { data: { display_name: nickname } } });
          if (result.error || !result.data.session) {
            return setMessage("Conectarea ca invitat nu a reușit. Încearcă din nou în câteva momente.");
          }
        } else if (!data.session.user.is_anonymous) {
          return setMessage("Ești deja autentificat. Pentru a participa ca invitat, deschide linkul într-o fereastră privată.");
        }
        const result = await joinAsGuest({ campaignId: campaign.id, nickname });
        if (result.error !== undefined) return setMessage(result.error);
        setGuest({ id: result.id, name: result.name });
      } catch {
        setMessage("Conexiunea s-a întrerupt. Încearcă din nou.");
      }
    });
  }

  function post() {
    if (pending || !clip || watched !== clip.id) return;
    setMessage("");
    start(async () => {
      try {
        const error = await postAsGuest({ campaignId: campaign.id, clipId: clip.id });
        if (error === "rejoin") return window.location.reload();
        if (error) return setMessage(error);
        setFinished(true);
      } catch {
        setMessage("Nu am putut confirma postarea. Reîncearcă folosind același clip.");
      }
    });
  }

  if (finished && guest) return <MyRanking campaign={campaign} guest={guest} initial={initial} />;
  return (
    <div className="space-y-4">
      <Progress aria-label="Progresul înscrierii" value={guest ? (watched === clip?.id ? 80 : 60) : pending ? 40 : 20} />
      {!guest ? (
        <Card>
          <form onSubmit={enter} className="space-y-4">
            {identity ? <h2 className="text-xl font-bold wrap-anywhere">Continuă ca {identity.name}</h2> : (
              <label className="block space-y-2">
                <span className="font-semibold">Cum vrei să apari în clasament?</span>
                <Input name="nickname" autoComplete="nickname" placeholder="Pseudonimul tău" minLength={2}
                  maxLength={20} disabled={pending} className="h-12 text-base" required />
                <span className="block text-sm text-muted">Între 2 și 20 de caractere. Nu ai nevoie de parolă.</span>
              </label>
            )}
            <Button className="min-h-12 w-full" type="submit" disabled={pending}>
              {pending ? "Se face înscrierea…" : "Intră în campanie"} <ArrowRight aria-hidden />
            </Button>
          </form>
        </Card>
      ) : !clip && campaign.allows_original ? (
        <EmptyState icon={Film} title="Campania primește clipuri filmate de tine."
          description="Ești înscris. Ca să trimiți propriul videoclip cu piesa campaniei, creează-ți un cont de clipper."
          action={<Button asChild>
            <Link href={withReturn("/inregistrare", returnPath("/campanii/" + campaign.id))}>Creează cont</Link>
          </Button>} />
      ) : !clip ? (
        <EmptyState icon={Film} title="Biblioteca se pregătește."
          description="Ești înscris. Primul clip aprobat va apărea aici automat."
          action={<Button variant="secondary" onClick={() => router.refresh()}>Verifică din nou</Button>} />
      ) : (
        <>
          <label className="block space-y-2">
            <span className="font-semibold">Alege un clip și pornește redarea</span>
            <select className="h-12 w-full rounded-xl border border-border bg-surface px-3 text-base"
              value={clip.id} disabled={pending} onChange={(event) => {
                setSelected(event.target.value); setWatched(""); setMessage("");
              }}>
              {clips.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
            </select>
          </label>
          <video key={clip.id} aria-label={clip.title} controls playsInline preload="metadata"
            className="mx-auto aspect-9/16 max-h-[50dvh] w-full rounded-card bg-black object-contain"
            src={clip.src} poster={clip.poster ?? undefined}
            onPlaying={() => { setSelected(clip.id); setWatched(clip.id); setMessage(""); }}
            onError={() => { setWatched(""); setMessage("Clipul nu poate fi redat. Alege alt clip sau reîncarcă pagina."); }} />
          <p className="text-sm text-muted">Simulezi o postare pe TikTok. Nu publicăm nimic pe contul tău.</p>
          <Button className="min-h-12 w-full" disabled={pending || watched !== clip.id} onClick={post}>
            {pending ? "Se salvează…" : "Am postat"}
          </Button>
        </>
      )}
      {message && <p className="text-sm text-danger" role="alert">{message}</p>}
    </div>
  );
}
