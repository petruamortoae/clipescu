"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { returnPath, withReturn } from "@/app/(auth)/return-path";
import { Button } from "@/components/ui/button";

/** "Intră în cont" for a visitor: after sign-in they come back to the page they were on. */
export function LoginLink() {
  const pathname = usePathname();
  return (
    <Button asChild size="sm" variant="secondary">
      <Link href={withReturn("/login", returnPath(pathname))}>Intră în cont</Link>
    </Button>
  );
}
