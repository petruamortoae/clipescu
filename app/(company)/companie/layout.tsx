import { LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireStaff } from "./_lib/access";
import { signOut } from "./_lib/sign-out";

export default async function CompanyLayout({ children }: LayoutProps<"/companie">) {
  const { profile } = await requireStaff();

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <nav aria-label="Companie" className="flex items-center gap-5">
            <Link href="/companie" className="text-lg font-bold tracking-tight">
              Clipescu
            </Link>
            <Link
              href="/companie"
              className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-text"
            >
              Campanii
            </Link>
            <Link
              href="/companie/verificare"
              className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-text"
            >
              Verificare
            </Link>
            <Link
              href="/companie/analytics"
              className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-text"
            >
              Analytics
            </Link>
          </nav>
          <form action={signOut} className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-sm text-muted sm:inline">{profile.display_name}</span>
            <Button type="submit" variant="ghost" size="icon" aria-label="Ieși din cont">
              <LogOut aria-hidden />
            </Button>
          </form>
        </div>
      </header>
      {children}
    </>
  );
}
