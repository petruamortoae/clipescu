"use client";

import { Check, Copy, Maximize, Trophy } from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { joinUrlFor } from "@/app/clasament/[code]/join-url";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";

type Props = {
  code: string;
  /** False for an ended campaign or one that needs approval: the public join is closed. */
  open: boolean;
  /** The join address built on the server from the public app URL. Null when that URL is not usable on a phone. */
  joinUrl: string | null;
};

// The browser origin is stable for the lifetime of the document.
const subscribeOrigin = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => null;

/** The public pages of a live or ended campaign: ranking, big screen and the join QR code. */
export function PublicLinks({ code, open, joinUrl }: Props) {
  const origin = useSyncExternalStore(subscribeOrigin, browserOrigin, serverOrigin);
  const [copied, setCopied] = useState(false);
  const board = "/clasament/" + encodeURIComponent(code);
  const path = "/join/" + encodeURIComponent(code);
  // Same rule as the big screen: no QR code for an address a phone cannot reach.
  const scannable = joinUrl ?? joinUrlFor(code, origin);
  const link = scannable ?? (origin ? origin + path : path);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      toast.error("Linkul nu a putut fi copiat. Selectează-l și copiază-l manual.");
    }
  }

  return (
    <Card aria-label="Pagini publice" className="gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href={board}>
              <Trophy aria-hidden /> Clasament public
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href={board + "?ecran=1"} target="_blank" rel="noopener noreferrer">
              <Maximize aria-hidden /> Ecran mare
              <span className="sr-only">(se deschide într-o filă nouă)</span>
            </a>
          </Button>
        </div>
        {open ? (
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-xs font-medium text-muted">Link de intrare pentru clipperi</p>
            <div className="flex min-w-0 items-center gap-2">
              <a href={path} className="min-w-0 truncate text-sm text-text hover:text-primary">
                {link}
              </a>
              <Button type="button" variant="ghost" size="icon-sm" onClick={copy} aria-label="Copiază linkul de intrare">
                {copied ? <Check aria-hidden className="text-ok" /> : <Copy aria-hidden />}
              </Button>
              <span role="status" className="text-xs text-muted">
                {copied ? "Copiat" : ""}
              </span>
            </div>
            {origin && !scannable && (
              <p className="text-xs text-warn">
                Codul QR apare doar la adresa publică a aplicației sau la cea din rețeaua locală.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">Intrarea cu cod QR este închisă pentru această campanie.</p>
        )}
      </div>
      {open && scannable && (
        <a href={path} aria-label="Cod QR pentru intrarea în campanie" className="block w-28 shrink-0">
          <QRCodeSVG value={scannable} level="M" marginSize={2} size={256} className="h-auto w-full rounded-lg" />
        </a>
      )}
    </Card>
  );
}
