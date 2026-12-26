"use client";

/**
 * Points that land count up (board 06 · 10 rewards): when a number is higher than the last time this browser saw it,
 * it rolls up from the old value over 900 ms and a "+N" chip pops beside it, once. The first view, a lower value and
 * reduced motion all show the number as it is. Screen readers get the final value only.
 */
import { useLayoutEffect, useRef } from "react";
import { cn } from "@gdg/ui/ui/cn";

const MOMENT_MS = 900;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function CountUp({
  value,
  storageKey,
  suffix = "",
  gainAt = "top",
  className,
}: {
  value: number;
  storageKey: string;
  suffix?: string;
  /** Where the "+N" chip pops: above the number, or to its left (inside clipped lists). */
  gainAt?: "top" | "left";
  className?: string;
}) {
  const num = useRef<HTMLSpanElement>(null);
  const gain = useRef<HTMLSpanElement>(null);

  // Before paint, so the old value shows first instead of flashing the new one.
  useLayoutEffect(() => {
    const el = num.current;
    if (!el) return;
    const final = `${value}${suffix}`;
    el.textContent = final;
    const key = `hub:count:${storageKey}`;
    let prev: number | null = null;
    try {
      const raw = localStorage.getItem(key);
      prev = raw === null ? null : Number(raw);
    } catch {
      return; // storage blocked: just show the value
    }
    const remember = () => {
      try {
        localStorage.setItem(key, String(value));
      } catch {}
    };
    if (prev === null || !Number.isFinite(prev) || prev >= value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      remember();
      return;
    }
    // Remembered once the roll has played, so a cut-short visit (or a repeated effect run) still gets to see it.
    const saved = setTimeout(remember, MOMENT_MS);

    const from = prev;
    el.textContent = `${from}${suffix}`;
    const chip = gain.current;
    if (chip) {
      chip.textContent = `+${value - from}`;
      chip.hidden = false;
      chip.animate(
        [
          { opacity: 0, transform: "translateY(6px) scale(0.6)" },
          { opacity: 1, transform: "translateY(0) scale(1.1)", offset: 0.4 },
          { opacity: 1, transform: "translateY(0) scale(1)", offset: 0.8 },
          { opacity: 0, transform: "translateY(-10px) scale(1)" },
        ],
        { duration: 1800, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" },
      );
    }
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / MOMENT_MS);
      el.textContent = `${Math.round(from + (value - from) * easeOut(p))}${suffix}`;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      clearTimeout(saved);
      cancelAnimationFrame(raf);
      el.textContent = final;
    };
  }, [value, storageKey, suffix]);

  return (
    <span className={className}>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
      <span aria-hidden className="relative tabular-nums">
        <span ref={num}>{`${value}${suffix}`}</span>
        <span
          ref={gain}
          hidden
          className={cn(
            "pointer-events-none absolute rounded-full border-2 border-ink bg-g-green px-1.5 font-mono text-[11px] leading-4 font-bold whitespace-nowrap text-white",
            gainAt === "top" ? "bottom-full left-1/2 mb-1 -translate-x-1/2" : "top-1/2 right-full mr-1.5 -translate-y-1/2",
          )}
        />
      </span>
    </span>
  );
}
