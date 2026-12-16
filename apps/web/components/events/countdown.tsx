"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@gdg/ui/ui/cn";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "in 3 days" / "in 5h 20m" / "in 12 min" / "now" / null once it has ended. */
export function untilLabel(startsAt: number, endsAt: number, now: number) {
  if (now >= endsAt) return null;
  if (now >= startsAt) return "Happening now";
  const ms = startsAt - now;
  if (ms >= 2 * DAY) return `Starts in ${Math.floor(ms / DAY)} days`;
  if (ms >= DAY) {
    const h = Math.floor((ms - DAY) / HOUR);
    return h > 0 ? `Starts in 1 day ${h}h` : "Starts in 1 day";
  }
  if (ms >= HOUR) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MIN);
    return m > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${h}h`;
  }
  return `Starts in ${Math.max(1, Math.ceil(ms / MIN))} min`;
}

/**
 * A live "Starts in …" chip. The page is cached for hours, so only the browser knows the real time: nothing
 * renders on the server or during hydration, then the chip appears and updates every 30 seconds.
 */
export function Countdown({ startsAt, endsAt, className }: { startsAt: string; endsAt: string; className?: string }) {
  const label = useSyncExternalStore(
    subscribe,
    () => untilLabel(Date.parse(startsAt), Date.parse(endsAt), Date.now()),
    () => null,
  );
  if (!label) return null;
  const live = label === "Happening now";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-1 font-mono text-xs font-bold tracking-wider uppercase",
        live ? "bg-g-red-text text-white" : "bg-g-yellow-ht text-ink",
        className,
      )}
    >
      <span aria-hidden="true" className="relative flex size-2">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />}
        <span className={cn("relative inline-flex size-2 rounded-full", live ? "bg-white" : "bg-ink")} />
      </span>
      {label}
    </span>
  );
}

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
