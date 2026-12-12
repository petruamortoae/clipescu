"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Every page fades in (150 ms). Next.js re-mounts this only when the route group
 * changes, so moves inside a group replay the fade by hand.
 */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const shown = useRef(pathname);

  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    ref.current?.animate({ opacity: [0, 1] }, { duration: 150, easing: "ease-out" });
  }, [pathname]);

  return (
    <div ref={ref} className="page-in flex flex-1 flex-col">
      {children}
    </div>
  );
}
