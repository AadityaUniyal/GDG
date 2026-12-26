"use client";

/**
 * Compact sticky header (board 04 · tabs as a branch, scrolled state): once the full hub header scrolls out of view, a
 * slim bar with the event name, its status and the next session slides down from the top (260 ms, transform only),
 * and slides away again when the header comes back. Hidden from assistive tech while out of view.
 */
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";

export function HubStickyBar({ watch, className, children }: { watch: string; className?: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => setShown(!entry.isIntersecting), { threshold: 0 });
    io.observe(target);
    return () => io.disconnect();
  }, [watch]);
  return (
    <div
      aria-hidden={!shown}
      inert={!shown}
      className={cn(
        "fixed inset-x-0 top-0 z-40 border-b-2 border-ink transition-transform duration-[var(--motion-base,260ms)] ease-[var(--ease-out,ease-out)] motion-reduce:transition-none",
        shown ? "translate-y-0" : "-translate-y-full",
        className,
      )}
    >
      {children}
    </div>
  );
}
