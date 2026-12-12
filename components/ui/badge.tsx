import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import type { Enums } from "@/types/database";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        neutral: "bg-border text-text",
        primary: "bg-primary text-on-primary",
        accent: "bg-accent text-bg",
        ok: "bg-ok/15 text-ok",
        warn: "bg-warn/15 text-warn",
        danger: "bg-danger/15 text-danger",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;
type BadgeProps = ComponentProps<"span"> & { variant?: BadgeVariant };

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

type Status =
  | Enums<"submission_status_t">
  | Enums<"clip_status_t">
  | Enums<"source_status_t">
  | Enums<"job_status_t">
  | Enums<"campaign_status_t">;

// One place for status colors and Romanian labels (shared PRD section 19).
const STATUS: Record<Status, { variant: BadgeVariant; label: string }> = {
  uploaded: { variant: "neutral", label: "Încărcat" },
  reviewing: { variant: "accent", label: "Se verifică" },
  approved: { variant: "ok", label: "Aprobat" },
  rejected: { variant: "danger", label: "Respins" },
  human_review: { variant: "warn", label: "Verificare umană" },
  posted: { variant: "ok", label: "Postat" },
  pending: { variant: "neutral", label: "În așteptare" },
  processing: { variant: "accent", label: "Se procesează" },
  ready: { variant: "neutral", label: "Gata" },
  hidden: { variant: "neutral", label: "Ascuns" },
  failed: { variant: "danger", label: "Eșuat" },
  transcribing: { variant: "accent", label: "Transcriere" },
  transcribed: { variant: "accent", label: "Transcris" },
  clipping: { variant: "accent", label: "Se taie clipurile" },
  queued: { variant: "neutral", label: "În coadă" },
  running: { variant: "accent", label: "Rulează" },
  done: { variant: "ok", label: "Terminat" },
  draft: { variant: "neutral", label: "Ciornă" },
  library_review: { variant: "warn", label: "Bibliotecă de aprobat" },
  live: { variant: "ok", label: "Activă" },
  ended: { variant: "neutral", label: "Încheiată" },
};

/** Badge for any status enum. Pass children to override the label. */
function StatusBadge({ status, children, ...props }: Omit<BadgeProps, "variant"> & { status: Status }) {
  const { variant, label } = STATUS[status];
  return (
    <Badge variant={variant} {...props}>
      {children ?? label}
    </Badge>
  );
}

export { Badge, StatusBadge, badgeVariants };
