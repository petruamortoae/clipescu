"use client";

import { Tabs as TabsPrimitive } from "radix-ui";
import { useEffect, useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

function Tabs({ className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-5", className)} {...props} />
  );
}

function TabsList({ className, children, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);

  // The underline slides to whichever trigger Radix marks as active.
  useEffect(() => {
    const list = listRef.current;
    const line = lineRef.current;
    if (!list || !line) return;
    const place = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      line.style.width = active ? `${active.offsetWidth - 24}px` : "0px";
      if (active) line.style.transform = `translateX(${active.offsetLeft + 12}px)`;
    };
    // Labels change width too: live counts, the font loading, a tab added later.
    const sizes = new ResizeObserver(place);
    const watch = () => {
      sizes.observe(list);
      list.querySelectorAll('[role="tab"]').forEach((tab) => sizes.observe(tab));
      place();
    };
    watch();
    const mutations = new MutationObserver(watch);
    mutations.observe(list, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    return () => {
      mutations.disconnect();
      sizes.disconnect();
    };
  }, []);

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn("relative flex gap-1 overflow-x-auto border-b border-border", className)}
      {...props}
    >
      {children}
      <span
        ref={lineRef}
        aria-hidden
        className="absolute bottom-0 left-0 h-0.5 rounded-pill bg-primary transition-[transform,width] duration-250 ease-out motion-reduce:transition-none"
      />
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "h-11 shrink-0 px-4 text-sm font-medium text-muted transition-colors hover:text-text focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-text",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content data-slot="tabs-content" className={cn("page-in", className)} {...props} />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
