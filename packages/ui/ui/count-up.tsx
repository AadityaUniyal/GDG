"use client";

import { useEffect, useRef } from "react";

/**
 * A number that counts up from 0 the first time it scrolls into view.
 * The server renders the final value, so it is correct without JavaScript and for crawlers.
 * Screen readers get the final value from the sr-only copy; the animated digits are aria-hidden.
 * Skipped when the user prefers reduced motion.
 */
export function CountUp({ value, duration = 1200, locale = "en-IN" }: { value: number; duration?: number; locale?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = value.toLocaleString(locale);

  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
          el.textContent = Math.round(value * eased).toLocaleString(locale);
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        el.textContent = "0";
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
  }, [value, duration, locale, final]);

  return (
    <>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden="true" className="tabular-nums">
        {final}
      </span>
    </>
  );
}
