"use client";

import { useState, type ReactNode } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type DetailLinkProps<T> = {
  title: string;
  description: string;
  load: () => Promise<T | null>;
  /** Shown as a toast when there is nothing to show. */
  failed: string;
  className?: string;
  children: (detail: T, reload: () => Promise<void>) => ReactNode;
};

/** A name in a table that opens its details from the right. */
export function DetailLink<T>({
  title,
  description,
  load,
  failed,
  className,
  children,
}: DetailLinkProps<T>) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<T | null>(null);

  async function show() {
    setOpen(true);
    // Opened before: show that, and replace it with fresh numbers.
    const loaded = await load().catch(() => null);
    if (loaded) setDetail(loaded);
    else if (!detail) {
      setOpen(false);
      toast.error(failed);
    }
  }

  /** New numbers after a change. Closed in the meantime: it stays closed. */
  async function refresh() {
    const loaded = await load().catch(() => null);
    if (loaded) setDetail(loaded);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) void show();
        else setOpen(false);
      }}
    >
      <DialogTrigger
        className={cn("min-h-11 text-left font-medium underline-offset-4 hover:underline", className)}
      >
        {title}
      </DialogTrigger>
      <DialogContent className="top-0 right-0 left-auto h-dvh max-h-dvh w-full max-w-xl translate-x-0 translate-y-0 gap-6 rounded-none">
        <DialogHeader>
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {detail ? (
          children(detail, refresh)
        ) : (
          <div role="status" className="flex flex-col gap-4">
            <span className="sr-only">Se încarcă</span>
            <div className="skeleton h-48 rounded-card" />
            <div className="skeleton h-72 rounded-card" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
