"use client";

import { Toaster as Sonner } from "sonner";

/** Mounted once in the root layout. Call toast.success("...") from any client component. */
function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      visibleToasts={3}
      toastOptions={{
        style: {
          background: "var(--color-surface)",
          borderColor: "var(--color-border)",
          color: "var(--color-text)",
          borderRadius: "var(--radius-card)",
          fontFamily: "inherit",
        },
        actionButtonStyle: { background: "var(--color-primary)", color: "var(--color-on-primary)" },
      }}
    />
  );
}

export { Toaster };
export { toast } from "sonner";
