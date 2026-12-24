"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@gdg/ui/ui/cn";

/**
 * "Starts in" as split-flap tiles (board 05, storyboard 15 · 06): each digit flips when it changes, every second in
 * the last hour. Under ten minutes the tiles turn red. More than a day away it shows days and hours. Only the browser
 * knows the real time, so the server and hydration render placeholder tiles of the same size (no layout jump).
 * Screen readers get one plain sentence, updated each minute, not every tick.
 */
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function parts(ms: number): [string, string][] {
  if (ms >= DAY) return [[String(Math.floor(ms / DAY)).padStart(2, "0"), "d"], [String(Math.floor((ms % DAY) / HOUR)).padStart(2, "0"), "h"], [String(Math.floor((ms % HOUR) / MIN)).padStart(2, "0"), "m"]];
  return [[String(Math.floor(ms / HOUR)).padStart(2, "0"), "h"], [String(Math.floor((ms % HOUR) / MIN)).padStart(2, "0"), "m"], [String(Math.floor((ms % MIN) / SEC)).padStart(2, "0"), "s"]];
}

function sentence(ms: number) {
  if (ms >= DAY) return `Starts in ${Math.floor(ms / DAY)} days ${Math.floor((ms % DAY) / HOUR)} hours`;
  if (ms >= HOUR) return `Starts in ${Math.floor(ms / HOUR)} hours ${Math.floor((ms % HOUR) / MIN)} minutes`;
  return `Starts in ${Math.max(1, Math.ceil(ms / MIN))} minutes`;
}

let listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribe(cb: () => void) {
  listeners.add(cb);
  timer ??= setInterval(() => listeners.forEach((l) => l()), SEC);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
      listeners = new Set();
    }
  };
}
const nowSecond = () => Math.floor(Date.now() / SEC) * SEC;

export function FlapCountdown({ to, className }: { to: string; className?: string }) {
  const now = useSyncExternalStore(subscribe, nowSecond, () => null);
  const ms = now === null ? null : Math.max(0, Date.parse(to) - now);
  const tiles = ms === null ? ([["--", "h"], ["--", "m"], ["--", "s"]] as [string, string][]) : parts(ms);
  const urgent = ms !== null && ms < 10 * MIN;
  return (
    <div className={className}>
      <p className="font-mono text-[11px] tracking-wider text-ink-muted uppercase">Starts in</p>
      <div aria-hidden className="mt-1.5 flex items-end gap-1.5 [perspective:400px]">
        {tiles.map(([v, unit]) => (
          <span key={unit} className="flex items-end gap-1">
            <span className="flex gap-0.5">
              {v.split("").map((ch, i) => (
                <span
                  // Re-keyed on the digit, so only a changed digit replays the flip.
                  key={`${unit}${i}${ch}`}
                  className={cn(
                    "grid h-10 w-7 place-items-center rounded-lg font-mono text-xl font-bold tabular-nums text-white",
                    urgent ? "bg-g-red" : "bg-ink",
                    ms !== null && "hub-flap",
                  )}
                >
                  {ch}
                </span>
              ))}
            </span>
            <span className="pb-1 font-mono text-xs text-ink-muted">{unit}</span>
          </span>
        ))}
      </div>
      <p className="sr-only" aria-live="off">
        {ms === null ? "" : sentence(ms)}
      </p>
    </div>
  );
}
