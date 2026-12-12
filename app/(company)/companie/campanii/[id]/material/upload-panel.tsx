"use client";

import { RotateCcw, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type DragEvent } from "react";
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
  const requestRef = useRef<XMLHttpRequest>(null);
  const [upload, setUpload] = useState<{ name: string; percent: number } | null>(null);
  const [over, setOver] = useState(false);
  /** Uploaded, but the work could not be started: no need to send the file again. */
  const [unregistered, setUnregistered] = useState<string | null>(null);
  const busy = upload !== null;

  // Closing the tab would lose the upload.
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  // Leaving the page stops the upload, so no file is left without a row.
  useEffect(() => () => requestRef.current?.abort(), []);

  async function start(file: File | undefined) {
    if (!file || busy) return;
    const problem = problemWith(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    const path = `${campaignId}/${crypto.randomUUID()}.${extensionOf(file)}`;
    const request = new XMLHttpRequest();
    requestRef.current = request;
    setUpload({ name: file.name, percent: 0 });
    try {
      await uploadSource(file, path, request, (percent) => setUpload({ name: file.name, percent }));
      await register(path);
    } catch (error) {
      if (!(error instanceof UploadCancelled)) {
        toast.error(error instanceof Error ? error.message : "Încărcarea nu a reușit.");
      }
    } finally {
      requestRef.current = null;
      setUpload(null);
    }
  }

  async function register(path: string) {
    const { error } = await registerSource({ campaignId, storagePath: path }).catch(() => ({
      error: "Filmarea e sus, dar s-a întrerupt conexiunea. Pornește prelucrarea din nou.",
    }));
    setUnregistered(error ? path : null);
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
                  onClick={() => requestRef.current?.abort()}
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
