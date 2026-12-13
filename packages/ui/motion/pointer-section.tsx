"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { pointerMotionOk } from "./prefs";

/**
 * A <section> that publishes the cursor position as CSS variables for its descendants:
 * --mx/--my (px from the section's corner, for spotlights) and --px/--py (-1…1 from the centre,
 * for .parallax layers). Writes happen at most once per frame; nothing runs for touch or reduced motion.
 */
export function PointerSection({ children, ...props }: ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !pointerMotionOk()) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const lx = x - r.left;
      const ly = y - r.top;
      el.style.setProperty("--mx", `${lx}px`);
      el.style.setProperty("--my", `${ly}px`);
      el.style.setProperty("--px", ((lx / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", ((ly / r.height) * 2 - 1).toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      frame ||= requestAnimationFrame(apply);
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const [k, v] of [["--mx", "-999px"], ["--my", "-999px"], ["--px", "0"], ["--py", "0"]]) el.style.setProperty(k, v);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section ref={ref} {...props}>
      {children}
    </section>
  );
}
