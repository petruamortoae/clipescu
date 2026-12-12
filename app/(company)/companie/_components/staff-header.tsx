import { LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/supabase/sign-out";

type StaffHeaderProps = {
  /** Name of the area, for screen readers. */
  label: string;
  home: string;
  links: { href: string; label: string }[];
  name: string;
};

/** Top bar of the company and the group pages. */
export function StaffHeader({ label, home, links, name }: StaffHeaderProps) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <nav aria-label={label} className="flex min-w-0 items-center gap-4 overflow-x-auto [scrollbar-width:none] sm:gap-5">
          <Link href={home} className="text-lg font-bold tracking-tight">
            Clipescu
          </Link>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-text"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <form action={signOut} className="flex min-w-0 items-center gap-3">
          <span className="hidden truncate text-sm text-muted sm:inline">{name}</span>
          <Button type="submit" variant="ghost" size="icon" aria-label="Ieși din cont">
            <LogOut aria-hidden />
          </Button>
        </form>
      </div>
    </header>
  );
}
