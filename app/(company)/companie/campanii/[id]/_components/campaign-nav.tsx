"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SPRING } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";

const PAGES = [
  { path: "material", label: "Material" },
  { path: "biblioteca", label: "Bibliotecă" },
  { path: "clipperi", label: "Clipperi" },
  { path: "scor", label: "Scor" },
];

export function CampaignNav({ campaignId }: { campaignId: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Campanie" className="flex gap-1 overflow-x-auto border-b border-border">
      {PAGES.map(({ path, label }) => {
        const href = `/companie/campanii/${campaignId}/${path}`;
        const active = pathname === href;
        return (
          <Link
            key={path}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-11 items-center px-4 text-sm font-medium transition-colors hover:text-text focus-visible:-outline-offset-2",
              active ? "text-text" : "text-muted",
            )}
          >
            {label}
            {active && (
              <motion.span
                layoutId="campaign-nav"
                transition={SPRING}
                className="absolute inset-x-3 bottom-0 h-0.5 rounded-pill bg-primary"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
