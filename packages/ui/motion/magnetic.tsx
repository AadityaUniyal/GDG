"use client";

import { useRef, type ReactNode } from "react";
import { pointerMotionOk } from "./prefs";

/**
 * Pulls its child a little toward the cursor while hovered (a "magnetic" button).
 * The padding/negative margin widens the catch area without changing layout.
 */
export function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  const onMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || !pointerMotionOk()) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--tx", `${((e.clientX - (r.left + r.width / 2)) * strength).toFixed(1)}px`);
    el.style.setProperty("--ty", `${((e.clientY - (r.top + r.height / 2)) * strength).toFixed(1)}px`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--tx", "0px");
    ref.current?.style.setProperty("--ty", "0px");
  };

  return (
    <span ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className="magnetic -m-3 inline-flex p-3">
      {children}
    </span>
  );
}
