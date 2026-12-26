/**
 * The journey track (board sections 05 and 08): every day of the event as a commit on one line. Finished days are
 * green with a tick, today is the yellow HEAD and breathes, days ahead are hollow on a dotted line. A blue dot under
 * a day means it has a live session; the other days are for tasks. Dates come from the event's own times.
 */
import type { CSSProperties } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { JourneyDot } from "./journey-dot";

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const short = (iso: string) => fmt.format(new Date(`${iso}T12:00:00Z`));

export function JourneyTrack({
  dates,
  today,
  sessionDays,
  labels = true,
  className,
}: {
  dates: string[];
  /** Today's IST date (YYYY-MM-DD). Before the event every day is ahead; after it every day is done. */
  today: string;
  sessionDays: Set<string>;
  labels?: boolean;
  className?: string;
}) {
  if (dates.length < 2) return null;
  const todayIndex = dates.indexOf(today);
  const doneUpTo = todayIndex >= 0 ? todayIndex : today > dates.at(-1)! ? dates.length : -1;
  return (
    <figure className={cn("w-full", className)}>
      <ol className="relative flex items-start justify-between" aria-label="Event days">
        {dates.map((d, i) => {
          const done = i < doneUpTo;
          const isToday = i === todayIndex;
          const status = done ? "done" : isToday ? "today" : "ahead";
          return (
            <li key={d} className="relative flex flex-1 flex-col items-center">
              {/* The line to the next day: solid once walked, dotted ahead. */}
              {i < dates.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[11px] left-1/2 h-0 w-full border-t-[3px]",
                    i < doneUpTo ? "hub-bar border-solid border-ink" : "border-dotted border-ink/60",
                  )}
                  style={i < doneUpTo ? ({ "--d": `${i * 70}ms` } as CSSProperties) : undefined}
                />
              )}
              <JourneyDot
                day={i + 1}
                summary={`Day ${i + 1} · ${short(d)} · ${status === "done" ? "done" : status === "today" ? "today" : "ahead"}${sessionDays.has(d) ? " · live session" : " · task day"}`}
                className={cn(
                  // The dot stays 24 px; an invisible ring makes the tap target 44 px.
                  "relative z-10 grid size-6 cursor-pointer place-items-center rounded-full border-[3px] border-ink text-[10px] font-black before:absolute before:-inset-2.5 before:content-['']",
                  done && "bg-g-green text-white",
                  isToday && "hub-breathe bg-g-yellow ring-4 ring-g-green/40",
                  status === "ahead" && "bg-white",
                )}
              >
                {done ? <span aria-hidden>✓</span> : null}
                <span className="sr-only">
                  Day {i + 1}, {short(d)}: {status === "done" ? "done" : status === "today" ? "today" : "ahead"}
                  {sessionDays.has(d) ? ", live session" : ""}
                </span>
              </JourneyDot>
              <span aria-hidden className={cn("mt-1.5 size-1.5 rounded-full", sessionDays.has(d) ? "bg-g-blue" : "bg-transparent")} />
              {labels && (
                <span aria-hidden className={cn("mt-1 font-mono text-[11px] whitespace-nowrap", isToday ? "font-bold" : "text-ink-muted", !isToday && "hidden sm:block")}>
                  {short(d)}
                  {isToday ? " · today" : ""}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {labels && [...sessionDays].some((d) => dates.includes(d)) && (
        <figcaption className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
          <span aria-hidden className="size-1.5 rounded-full bg-g-blue" /> Live session day. The days in between are for tasks.
        </figcaption>
      )}
    </figure>
  );
}
