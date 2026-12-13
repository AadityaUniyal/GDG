"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";

type Notch = "none" | "top-right" | "bottom-left";

/**
 * The brand guide's signature container: a thick outlined rounded box with a stepped notch.
 * The outline is an SVG path sized to the element (so corner radii never stretch); before
 * hydration it falls back to a plain rounded border. Content stays in normal DOM flow.
 */
export function NotchCard({
  children,
  notch = "top-right",
  notchWidth = 120,
  notchHeight = 72,
  radius = 28,
  fill = "#ffffff",
  className,
  contentClassName,
}: {
  children: ReactNode;
  notch?: Notch;
  notchWidth?: number;
  notchHeight?: number;
  radius?: number;
  fill?: string;
  className?: string;
  contentClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Too small for a notch: draw a plain rounded rectangle.
  const canNotch =
    size !== null && notch !== "none" && size.w > notchWidth + radius * 3 && size.h > notchHeight + radius * 3;
  const pad = notch === "top-right" ? { paddingTop: notchHeight } : notch === "bottom-left" ? { paddingBottom: notchHeight } : {};

  return (
    <div ref={ref} className={cn("relative", className)}>
      {size ? (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
        >
          <path
            d={canNotch ? notchPath(size.w, size.h, notchWidth, notchHeight, radius) : roundedRect(size.w, size.h, radius)}
            transform={canNotch && notch === "bottom-left" ? `rotate(180 ${size.w / 2} ${size.h / 2})` : undefined}
            fill={fill}
            stroke="var(--color-ink)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : (
        <div aria-hidden="true" className="absolute inset-0 rounded-[2rem] border-2 border-ink" style={{ background: fill }} />
      )}
      <div className={cn("relative p-6 sm:p-10", contentClassName)} style={canNotch ? pad : undefined}>
        {children}
      </div>
    </div>
  );
}

/** Rounded rectangle with a stepped notch cut from the top-right corner (clockwise, y down). */
export function notchPath(w: number, h: number, nw: number, nh: number, r: number) {
  const s = 1; // inset by half the stroke so the outline isn't clipped
  const W = w - s;
  const H = h - s;
  return [
    `M ${s + r} ${s}`,
    `H ${W - nw - r}`,
    `A ${r} ${r} 0 0 1 ${W - nw} ${s + r}`, // convex corner, turn down
    `V ${nh - r}`,
    `A ${r} ${r} 0 0 0 ${W - nw + r} ${nh}`, // concave corner, turn right
    `H ${W - r}`,
    `A ${r} ${r} 0 0 1 ${W} ${nh + r}`,
    `V ${H - r}`,
    `A ${r} ${r} 0 0 1 ${W - r} ${H}`,
    `H ${s + r}`,
    `A ${r} ${r} 0 0 1 ${s} ${H - r}`,
    `V ${s + r}`,
    `A ${r} ${r} 0 0 1 ${s + r} ${s}`,
    "Z",
  ].join(" ");
}

function roundedRect(w: number, h: number, r: number) {
  const s = 1;
  return `M ${s + r} ${s} H ${w - s - r} A ${r} ${r} 0 0 1 ${w - s} ${s + r} V ${h - s - r} A ${r} ${r} 0 0 1 ${w - s - r} ${h - s} H ${s + r} A ${r} ${r} 0 0 1 ${s} ${h - s - r} V ${s + r} A ${r} ${r} 0 0 1 ${s + r} ${s} Z`;
}
