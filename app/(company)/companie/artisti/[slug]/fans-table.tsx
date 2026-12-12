"use client";

import { Check, Music2, UserPlus } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import type { Fan } from "@/lib/analytics/aggregate";
import { count, percent, PLATFORMS } from "@/lib/analytics/labels";
import { listItem } from "@/lib/motion/presets";
import { inviteFan } from "./actions";

type Campaign = { id: string; title: string };
type FansTableProps = {
  slug: string;
  fans: Fan[];
  /** "platform handle" of the fans invited before. */
  invited: string[];
  /** Live campaigns of the artist. */
  campaigns: Campaign[];
};

const day = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Bucharest",
});

/** Block "Top fani din comentarii" (shared PRD, section 24.5). */
export function FansTable({ slug, fans, invited, campaigns }: FansTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="text-right">Loc</TableHead>
          <TableHead>Fan</TableHead>
          <TableHead className="text-right">Comentarii</TableHead>
          <TableHead className="text-right">Clipuri</TableHead>
          <TableHead className="text-right">Pozitive</TableHead>
          <TableHead className="text-right">Citează artistul</TableHead>
          <TableHead className="text-right">Ultima dată</TableHead>
          {/* relative: keeps the hidden text inside the scrolling table, or the page gets wider. */}
          <TableHead className="relative">
            <span className="sr-only">Invitație</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {fans.map((fan) => {
          const key = `${fan.platform} ${fan.handle}`;
          return (
            <TableRow key={key}>
              <TableCell className="text-right text-lg font-bold">{fan.rank}</TableCell>
              <TableCell className="whitespace-nowrap">
                <span className="flex items-center gap-2 font-medium">
                  <PlatformIcon platform={fan.platform} />
                  {fan.handle}
                </span>
              </TableCell>
              <TableCell className="text-right">{count(fan.comments)}</TableCell>
              <TableCell className="text-right">{count(fan.clips)}</TableCell>
              <TableCell className="text-right">{percent(fan.positive)}</TableCell>
              <TableCell className="text-right">{count(fan.quotes)}</TableCell>
              <TableCell className="text-right whitespace-nowrap text-muted">
                {fan.lastAt ? day.format(new Date(fan.lastAt)) : "–"}
              </TableCell>
              <TableCell className="text-right">
                <Invite slug={slug} fan={fan} invited={invited.includes(key)} campaigns={campaigns} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

type InviteProps = { slug: string; fan: Fan; invited: boolean; campaigns: Campaign[] };

function Invite({ slug, fan, invited, campaigns }: InviteProps) {
  const router = useRouter();
  const selectId = useId();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id);
  const [pending, startTransition] = useTransition();

  if (invited || sent) {
    return (
      <motion.span
        // The button that opened the dialog is gone, so the focus comes here.
        ref={(badge) => {
          if (sent) badge?.focus({ preventScroll: true });
        }}
        tabIndex={-1}
        variants={listItem}
        initial={sent ? "hidden" : false}
        animate="show"
        className="inline-block outline-none"
      >
        <Badge variant="ok">
          <Check aria-hidden />
          Invitat
        </Badge>
      </motion.span>
    );
  }
  if (!campaignId) return <span className="text-muted">Nicio campanie activă</span>;
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button variant="secondary" aria-label={`Invită în campanie: ${fan.handle}`}>
          <UserPlus aria-hidden />
          Invită în campanie
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Inviți fanul {fan.handle}?</DialogTitle>
          <DialogDescription>
            Notăm invitația aici. Linkul îl trimite echipa ta, într-un răspuns sau într-un mesaj.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <label htmlFor={selectId} className="text-sm font-medium">
            Campania
          </label>
          <select
            id={selectId}
            value={campaignId}
            onChange={(event) => setCampaignId(event.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-bg px-3 text-base"
          >
            {campaigns.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            Renunță
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const { error } = await inviteFan({
                  slug,
                  platform: fan.platform,
                  handle: fan.handle,
                  campaignId,
                }).catch(() => ({ error: "Nu am putut salva invitația. Verifică conexiunea." }));
                if (error) {
                  toast.error(error);
                  return;
                }
                setOpen(false);
                setSent(true);
                toast.success("Am notat invitația.");
                router.refresh();
              })
            }
          >
            {pending ? "Se salvează…" : "Invită"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PlatformIcon({ platform }: { platform: Fan["platform"] }) {
  const label = PLATFORMS[platform];
  if (platform === "tiktok") return <Music2 role="img" aria-label={label} className="size-4 text-muted" />;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className="size-4 text-muted"
    >
      {platform === "instagram" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="2" y="5" width="20" height="14" rx="4" />
          <path d="M10 9l5 3-5 3z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
