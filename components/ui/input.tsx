import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// text-base keeps iOS Safari from zooming in on focus.
function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-xl border border-border bg-bg px-4 text-base text-text placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-text",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
