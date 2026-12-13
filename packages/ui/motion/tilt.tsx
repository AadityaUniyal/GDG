"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { pointerMotionOk } from "./prefs";

/**
 * Tilts its content toward the cursor in 3D with a soft glare, like a card in the hand.
 * Max angle is small (default 7°) so text stays readable. Mouse/trackpad only; static otherwise.
 */
export function Tilt({ children, className, max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || !pointerMotionOk()) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const nx = (clientX - r.left) / r.width; // 0…1
      const ny = (clientY - r.top) / r.height;
      el.dataset.active = "";
      el.style.setProperty("--ry", `${((nx - 0.5) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - ny) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(nx * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(ny * 100).toFixed(1)}%`);
    });
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    delete el.dataset.active;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={cn("tilt relative", className)}>
      {children}
      <span aria-hidden="true" className="tilt-glare" />
    </div>
  );
}
