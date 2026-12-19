"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@gdg/ui/ui/cn";

// One shared 1-second clock for every countdown on the page.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let now = 0;
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
const getSnapshot = () => now || Date.now();
const getServerSnapshot = () => null;

const UNITS = [
  { label: "days", ms: 86_400_000, bg: "bg-g-blue-ht" },
  { label: "hrs", ms: 3_600_000, bg: "bg-g-red-ht" },
  { label: "min", ms: 60_000, bg: "bg-g-yellow-ht" },
  { label: "sec", ms: 1000, bg: "bg-g-green-ht" },
] as const;

/** Splits a duration into whole days, hours, minutes and seconds. */
export function splitDuration(ms: number): number[] {
  return UNITS.reduce<{ rest: number; out: number[] }>(
    (acc, u) => {
      const v = Math.floor(acc.rest / u.ms);
      return { rest: acc.rest - v * u.ms, out: [...acc.out, v] };
    },
    { rest: Math.max(0, ms), out: [] },
  ).out;
}

/** Live "starts in" tiles. Renders placeholders on the server, so the HTML never shows a stale time. */
export function Countdown({ to, endsAt, className }: { to: string; endsAt?: string; className?: string }) {
  const t = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const target = new Date(to).getTime();
  const values: (number | null)[] = t === null ? UNITS.map(() => null) : splitDuration(target - t);
  const started = t !== null && target <= t;
  // A cached page can outlive the event: once it has ended, say nothing rather than "Happening now".
  if (started && endsAt && new Date(endsAt).getTime() <= t) return null;

  if (started) {
    return <p className={cn("font-mono text-sm font-medium uppercase", className)}>Happening now 🎉</p>;
  }
  return (
    <div className={cn("flex gap-2", className)} role="timer" aria-label="Time until the event starts">
      {UNITS.map((u, i) => (
        <div key={u.label} className={cn("grid min-w-14 place-items-center rounded-xl border-2 border-ink px-2 py-1.5", u.bg)}>
          <span className="font-mono text-2xl leading-none font-bold tabular-nums">
            {values[i] === null ? "--" : String(values[i]).padStart(2, "0")}
          </span>
          <span className="mt-0.5 font-mono text-[10px] tracking-wider uppercase">{u.label}</span>
        </div>
      ))}
    </div>
  );
}
