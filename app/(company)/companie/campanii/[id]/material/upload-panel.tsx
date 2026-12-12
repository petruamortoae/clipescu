"use client";

import { RotateCcw, Upload, X } from "lucide-react";
import { useRef, useState, useSyncExternalStore, useTransition, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import { registerSource } from "./actions";
import { MAX_SOURCE_MB } from "./data";

const TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime" };

/** Romanian reason why a file cannot be used, or null. */
function problemWith(file: File): string | null {
  if (!TYPES[extensionOf(file)]) return "Alege un fișier MP4 sau MOV.";
  if (file.size === 0) return "Fișierul este gol.";
  if (file.size > MAX_SOURCE_MB * 1024 * 1024) {
    return `Fișierul are ${Math.ceil(file.size / 1024 / 1024)} MB. Limita este ${MAX_SOURCE_MB} MB.`;
  }
  return null;
}

const extensionOf = (file: File) => file.name.split(".").at(-1)?.toLowerCase() ?? "";

class UploadCancelled extends Error {}

type UploadState =
  | { kind: "sending"; name: string; percent: number; request: XMLHttpRequest }
  /** Uploaded, but the work could not be started: no need to send the file again. */
  | { kind: "unregistered"; path: string };

/**
 * Uploads by campaign, outside React: an upload goes on while the user looks at
 * another page, and its progress is there when they come back.
 */
const uploads = new Map<string, UploadState>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Closing the tab would lose the upload. */
const warn = (event: BeforeUnloadEvent) => event.preventDefault();

function setUpload(campaignId: string, state: UploadState | null) {
  if (state) uploads.set(campaignId, state);
  else uploads.delete(campaignId);
  if ([...uploads.values()].some(({ kind }) => kind === "sending")) {
    window.addEventListener("beforeunload", warn);
  } else window.removeEventListener("beforeunload", warn);
  for (const listener of listeners) listener();
}

/**
 * Straight from the browser to Storage, as the signed-in user. XMLHttpRequest,
 * because fetch (and so supabase-js) cannot report upload progress.
 */
async function uploadSource(
  file: File,
  path: string,
  request: XMLHttpRequest,
  onProgress: (percent: number) => void,
): Promise<void> {
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesiunea a expirat. Intră din nou în cont.");

  await new Promise<void>((resolve, reject) => {
    request.open("POST", `${supabaseUrl()}/storage/v1/object/sources/${path}`);
    request.setRequestHeader("authorization", `Bearer ${token}`);
    request.setRequestHeader("apikey", supabaseAnonKey());
    request.setRequestHeader("content-type", TYPES[extensionOf(file)]);
    request.upload.onprogress = ({ loaded, total }) => onProgress((loaded / total) * 100);
    request.onload = () => {
      if (request.status < 300) resolve();
      else if (request.status === 413 || request.responseText.includes("maximum allowed size")) {
        reject(new Error(`Fișierul depășește limita de ${MAX_SOURCE_MB} MB.`));
      } else reject(new Error("Încărcarea a fost refuzată. Intră din nou în cont și reîncearcă."));
    };
    request.onerror = () => reject(new Error("S-a întrerupt conexiunea. Încearcă din nou."));
    request.onabort = () => reject(new UploadCancelled());
    request.send(file);
  });
}

type UploadPanelProps = {
  campaignId: string;
  /** Smaller, once the campaign has material. */
  compact: boolean;
  onUploaded: () => void;
};

export function UploadPanel({ campaignId, compact, onUploaded }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const state = useSyncExternalStore(
    subscribe,
    () => uploads.get(campaignId) ?? null,
    () => null,
  );
  const upload = state?.kind === "sending" ? state : null;
  const unregistered = state?.kind === "unregistered" ? state.path : null;
  const busy = upload !== null;

  async function start(file: File | undefined) {
    if (!file || busy) return;
    const problem = problemWith(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    const path = `${campaignId}/${crypto.randomUUID()}.${extensionOf(file)}`;
    const request = new XMLHttpRequest();
    const show = (percent: number) =>
      setUpload(campaignId, { kind: "sending", name: file.name, percent, request });
    show(0);
    try {
      await uploadSource(file, path, request, show);
      await register(path);
    } catch (error) {
      setUpload(campaignId, null);
      if (!(error instanceof UploadCancelled)) {
        toast.error(error instanceof Error ? error.message : "Încărcarea nu a reușit.");
      }
    }
  }

  async function register(path: string) {
    const { error } = await registerSource({ campaignId, storagePath: path }).catch(() => ({
      error: "Filmarea e sus, dar s-a întrerupt conexiunea. Pornește prelucrarea din nou.",
    }));
    setUpload(campaignId, error ? { kind: "unregistered", path } : null);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Filmarea e sus. Începe tăierea.");
    onUploaded();
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void start(event.dataTransfer.files[0]);
  }

  return (
    <section
      aria-label="Încarcă material"
      data-active={over || busy}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn(
        "crop-marks flex flex-col items-center gap-4 rounded-card border border-dashed border-border px-6 text-center transition-colors",
        compact ? "py-6 sm:flex-row sm:justify-between sm:text-left" : "py-16",
        over && "bg-surface",
      )}
    >
      {upload ? (
        <div className="flex w-full flex-col gap-3 text-left">
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 truncate font-medium">{upload.name}</p>
            <div className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums text-muted">
                {upload.percent < 100 ? `${Math.floor(upload.percent)}%` : "Se salvează"}
              </span>
              {upload.percent < 100 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Oprește încărcarea"
                  onClick={() => upload.request.abort()}
                >
                  <X aria-hidden />
                </Button>
              )}
            </div>
          </div>
          <Progress value={upload.percent} aria-label="Încărcare" />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <h2 className={cn("font-semibold text-balance", compact ? "text-lg" : "text-2xl sm:text-3xl")}>
              {compact ? "Mai ai o filmare?" : "Încarcă primul material al campaniei."}
            </h2>
            <p className="text-sm text-muted">
              Trage fișierul aici sau alege-l. MP4 sau MOV, cu vorbire, maximum {MAX_SOURCE_MB} MB.
            </p>
          </div>
          {unregistered ? (
            <RegisterAgain onClick={() => register(unregistered)} />
          ) : (
            <Button
              variant={compact ? "secondary" : "primary"}
              size={compact ? "md" : "lg"}
              onClick={() => inputRef.current?.click()}
            >
              <Upload aria-hidden />
              Alege filmarea
            </Button>
          )}
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,.mp4,.mov"
        aria-label="Fișier video"
        className="hidden"
        onChange={(event) => {
          void start(event.target.files?.[0]);
          // The same file can be picked again after an error.
          event.target.value = "";
        }}
      />
    </section>
  );
}

function RegisterAgain({ onClick }: { onClick: () => Promise<void> }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button disabled={pending} onClick={() => startTransition(onClick)}>
      <RotateCcw aria-hidden />
      {pending ? "Pornesc" : "Pornește prelucrarea"}
    </Button>
  );
}
