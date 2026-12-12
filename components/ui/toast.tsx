"use client";

import { Toaster as Sonner } from "sonner";

/** Mounted once in the root layout. Call toast.success("...") from any client component. */
function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      toastOptions={{
        style: {
          background: "var(--color-surface)",
          borderColor: "var(--color-border)",
          color: "var(--color-text)",
          borderRadius: "var(--radius-card)",
        },
      }}
    />
  );
}

export { Toaster };
export { toast } from "sonner";
