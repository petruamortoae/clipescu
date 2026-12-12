"use client";

import { useRef, useState, type FormEvent } from "react";
import { LockKeyhole, Sparkles, Upload } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { unlockedArea } from "@/lib/motion/presets";
import { createClient } from "@/lib/supabase/client";
import type { Campaign, CampaignDetails } from "../data";
import { checkUpload, submitVideo } from "./actions";
import { exampleCaption, replacesTypedText } from "./example-caption";
import { downloadKey, platforms, VIDEO_HINT, videoExtension } from "./workflow";

const selectStyle = "h-12 w-full rounded-xl border border-border bg-bg px-3 text-base text-text";

export function UploadForm({ campaign, details }: { campaign: Campaign; details: CampaignDetails }) {
  const { clipperId, clips, status } = details;
  const unlocked = !!clipperId && status === "accepted";
  const [open, setOpen] = useState(false);
  const [downloaded, setDownloaded] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  // Without a library there is nothing to cut from.
  const [original, setOriginal] = useState(campaign.allows_original && details.clips.length === 0);
  // A retry after a failed server action can reuse the file already in Storage.
  const uploaded = useRef<{ file: File; id: string } | null>(null);
  const captionField = useRef<HTMLTextAreaElement>(null);
  // The clipper is asked before an example replaces what they typed.
  const [replacing, setReplacing] = useState(false);

  function fillExample(confirmed: boolean) {
    const field = captionField.current;
    if (!field) return;
    const example = exampleCaption(campaign);
    if (!confirmed && replacesTypedText(field.value, example)) return setReplacing(true);
    field.value = example;
    setReplacing(false);
    setMessage("");
    field.focus();
  }

  function toggle() {
    if (!clipperId || progress) return;
    if (!open) {
      try {
        setDownloaded(clips.filter(({ id }) =>
          localStorage.getItem(downloadKey(campaign.id, clipperId, id)) === "1").map(({ id }) => id));
      } catch {
        setDownloaded([]);
      }
    }
    uploaded.current = null;
    setMessage("");
    setSaved(false);
    setReplacing(false);
    setOpen(!open);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (progress || !unlocked) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    const caption = String(form.get("caption") ?? "").trim();
    const platform = form.get("platform");
    const libraryClipId = original ? null : String(form.get("libraryClipId") ?? "") || null;
    if (!(file instanceof File)) return setMessage(VIDEO_HINT);
    const extension = videoExtension(file.type, file.size);
    if (!extension) return setMessage(VIDEO_HINT);
    if (!caption) return setMessage("Adaugă descrierea clipului.");
    if (platform !== "tiktok" && platform !== "instagram" && platform !== "youtube") {
      return setMessage("Alege o platformă.");
    }

    setMessage("");
    try {
      if (uploaded.current?.file !== file) {
        setProgress("Se verifică limita de azi…");
        const denied = await checkUpload(campaign.id);
        if (denied) return setMessage(denied);
        const id = crypto.randomUUID();
        const path = campaign.id + "/" + clipperId + "/" + id + "." + extension;
        setProgress("Se încarcă fișierul…");
        const { error } = await createClient().storage.from("submissions")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (error) return setMessage("Încărcarea nu a reușit. Verifică fișierul și conexiunea.");
        uploaded.current = { file, id };
      }
      setProgress("Se trimite la verificare…");
      const error = await submitVideo({
        campaignId: campaign.id, fileId: uploaded.current.id, extension, caption, platform, libraryClipId,
        original: original && campaign.allows_original,
      });
      if (error) return setMessage(error);
      uploaded.current = null;
      setOpen(false);
      setSaved(true);
    } catch {
      setMessage("Conexiunea s-a întrerupt. Verifică lista și încearcă din nou.");
    } finally {
      setProgress("");
    }
  }

  return (
    <div className="space-y-3">
      <motion.div key={unlocked ? "open" : "locked"} initial="hidden" animate="show"
        variants={unlocked ? unlockedArea : undefined}>
        <Button type="button" className="min-h-12" aria-expanded={unlocked && open}
          disabled={!unlocked || !!progress} onClick={toggle}>
          {unlocked ? <Upload size={16} aria-hidden /> : <LockKeyhole size={16} aria-hidden />}
          Încarcă versiunea finală
        </Button>
      </motion.div>
      {!unlocked && <p className="text-sm text-muted">Încărcarea este rezervată participanților acceptați.</p>}
      {saved && <p role="status" className="text-sm text-ok">Clipul a fost trimis la verificare.</p>}
      {unlocked && open && (
        <Card>
          <form onSubmit={submit} aria-busy={!!progress}>
            <fieldset disabled={!!progress} className="grid min-w-0 gap-4 sm:grid-cols-2">
              {campaign.allows_original && (
                <label className="min-w-0 space-y-2 text-sm sm:col-span-2">
                  <span>Tipul clipului</span>
                  <select className={selectStyle} value={original ? "original" : "cut"}
                    onChange={(event) => setOriginal(event.target.value === "original")}>
                    <option value="cut">Tăiat din materialul campaniei</option>
                    <option value="original">Conținut original, filmat de mine</option>
                  </select>
                  {original && (
                    <span className="block wrap-anywhere text-muted">
                      Filmează-te cum vrei: dans, reacție, o poveste. În clip trebuie să se audă
                      {campaign.track_title ? " piesa „" + campaign.track_title + "”" : " muzica artistului"}.
                      Echipa campaniei îl aprobă înainte să îl postezi.
                    </span>
                  )}
                </label>
              )}
              <label className="min-w-0 space-y-2 text-sm sm:col-span-2">
                <span>Fișier video</span>
                <Input name="file" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" required
                  className="h-auto py-3 text-base" onChange={() => { uploaded.current = null; setMessage(""); }} />
                <span className="block text-muted">{VIDEO_HINT}</span>
              </label>
              <div className="min-w-0 space-y-2 text-sm sm:col-span-2">
                <label className="block space-y-2">
                  <span>Descrierea postării</span>
                  <Textarea ref={captionField} name="caption" rows={3} required className="text-base"
                    onChange={() => setReplacing(false)} />
                  <span className="block wrap-anywhere text-muted">
                    Include {campaign.artist_name || "numele artistului"}
                    {campaign.track_title ? " și piesa „" + campaign.track_title + "”" : " și titlul piesei, dacă există"}.
                    Adaugă #ad sau #publicitate.
                  </span>
                </label>
                {replacing ? (
                  <div role="group" aria-label="Înlocuiești descrierea?" className="flex flex-wrap items-center gap-2">
                    <span role="status" className="text-text">Înlocuiești textul scris cu exemplul?</span>
                    <Button type="button" size="sm" variant="secondary" onClick={() => fillExample(true)}>
                      Înlocuiește
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReplacing(false)}>
                      Păstrează textul meu
                    </Button>
                  </div>
                ) : (
                  <Button type="button" size="sm" variant="secondary" onClick={() => fillExample(false)}>
                    <Sparkles aria-hidden />
                    Completează un exemplu
                  </Button>
                )}
              </div>
              <label className="min-w-0 space-y-2 text-sm">
                <span>Platformă</span>
                <select name="platform" className={selectStyle} required>
                  {Object.entries(platforms).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
              {!original && <label className="min-w-0 space-y-2 text-sm">
                <span>Pornește de la (opțional)</span>
                <select name="libraryClipId" className={selectStyle}>
                  <option value="">Fără clip de pornire</option>
                  {clips.map((clip, index) => downloaded.includes(clip.id) && (
                    <option key={clip.id} value={clip.id}>{clip.title || "Clipul " + (index + 1)}</option>
                  ))}
                </select>
                <span className="block text-muted">Aici apar clipurile descărcate din acest browser.</span>
              </label>}
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <Button type="submit" className="min-h-12">Trimite la verificare</Button>
                <Button type="button" className="min-h-12" variant="ghost" onClick={toggle}>Renunță</Button>
              </div>
            </fieldset>
            {progress && <p className="mt-3 text-sm text-muted" role="status">{progress}</p>}
            {message && <p className="mt-3 text-sm text-danger" role="alert">{message}</p>}
          </form>
        </Card>
      )}
    </div>
  );
}
