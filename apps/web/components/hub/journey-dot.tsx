"use client";

/**
 * One day on the journey track as a commit you can tap (board 12): the dot pops and a toast reads out the day, which
 * matters on phones, where only today's date is printed under the track.
 */
import { useRef, type ReactNode } from "react";
import { toast } from "./toast";

export function JourneyDot({ className, day, summary, children }: { className: string; day: number; summary: string; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      onClick={() => {
        const el = ref.current;
        if (el) {
          el.classList.remove("hub-tap");
          void el.offsetWidth; // restart the pop on a second tap
          el.classList.add("hub-tap");
          // Hand the dot back to its own loop (today's breathe) once the pop is done.
          el.addEventListener("animationend", () => el.classList.remove("hub-tap"), { once: true });
        }
        toast({ tone: "info", command: `git show day-${day}`, title: summary });
      }}
    >
      {children}
    </button>
  );
}
