"use client";

import { useEffect, useRef } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { pointerMotionOk } from "@gdg/ui/motion/prefs";

/**
 * Byte's states. These names are the contract for the Rive state machine too (docs/BYTE-CHARACTER.md):
 * the SVG below is the reference rig and the fallback when the Rive file is missing or motion is reduced.
 */
export type Mood = "idle" | "wave" | "point" | "thinking" | "talking" | "happy" | "celebrate" | "oops";
export const MOODS: readonly Mood[] = ["idle", "wave", "point", "thinking", "talking", "happy", "celebrate", "oops"];

/**
 * "Byte", the chapter's buddy: an original character built from the brand's shapes (a blue
 * rounded body, a white visor face, four-colour antenna and limbs). Eyes follow the cursor.
 * Each arm is a two-layer rig pivoting at the shoulder: the outer group holds the pose and springs
 * between poses (CSS transition), the inner group adds the loop on top (wave, gesture, tap).
 * All motion is CSS (.buddy-* in brand.css) and switches off with prefers-reduced-motion.
 */
export function BuddyAvatar({ mood = "idle", size = 72, track = true, className }: { mood?: Mood; size?: number; track?: boolean; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !track || !pointerMotionOk()) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.45);
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 260);
        el.style.setProperty("--ex", `${((dx / dist) * 4 * reach).toFixed(2)}px`);
        el.style.setProperty("--ey", `${((dy / dist) * 3 * reach).toFixed(2)}px`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [track]);

  const happy = mood === "happy" || mood === "wave" || mood === "celebrate";
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox="0 0 120 130"
      width={size}
      height={(size * 130) / 120}
      data-mood={mood}
      className={cn("buddy overflow-visible", className)}
    >
      <g className="buddy-body">
        {/* shadow */}
        <ellipse className="buddy-shadow" cx="60" cy="126" rx="30" ry="4" fill="#1e1e1e" opacity=".15" />
        {/* antenna */}
        <path d="M60 30 V14" stroke="#1e1e1e" strokeWidth="3" strokeLinecap="round" />
        <circle className="buddy-antenna" cx="60" cy="11" r="7" stroke="#1e1e1e" strokeWidth="2.5" />
        {/* feet */}
        <rect x="38" y="108" width="16" height="12" rx="6" fill="#ea4335" stroke="#1e1e1e" strokeWidth="2.5" />
        <rect x="66" y="108" width="16" height="12" rx="6" fill="#ea4335" stroke="#1e1e1e" strokeWidth="2.5" />
        {/* body */}
        <rect x="20" y="28" width="80" height="86" rx="34" fill="#4285f4" stroke="#1e1e1e" strokeWidth="3" />
        <path d="M30 96 Q60 112 90 96" stroke="#57caff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".9" />
        {/* visor face */}
        <rect x="30" y="42" width="60" height="42" rx="20" fill="#fff" stroke="#1e1e1e" strokeWidth="2.5" />
        {/* cheeks */}
        <ellipse cx="38" cy="72" rx="5" ry="3" fill="#ff7daf" opacity=".85" />
        <ellipse cx="82" cy="72" rx="5" ry="3" fill="#ff7daf" opacity=".85" />
        {/* eyes */}
        <g className="buddy-eyes">
          {happy ? (
            <>
              <path d="M42 63 Q48 55 54 63" stroke="#1e1e1e" strokeWidth="3.5" strokeLinecap="round" fill="none" />
              <path d="M66 63 Q72 55 78 63" stroke="#1e1e1e" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            </>
          ) : mood === "oops" ? (
            <>
              <path d="M43 56 L53 64 M53 56 L43 64" stroke="#1e1e1e" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M67 56 L77 64 M77 56 L67 64" stroke="#1e1e1e" strokeWidth="3.5" strokeLinecap="round" />
            </>
          ) : (
            <g className="buddy-blink">
              <ellipse cx="48" cy="60" rx="5.5" ry="7" fill="#1e1e1e" />
              <ellipse cx="72" cy="60" rx="5.5" ry="7" fill="#1e1e1e" />
              <circle cx="50" cy="57" r="2" fill="#fff" />
              <circle cx="74" cy="57" r="2" fill="#fff" />
            </g>
          )}
        </g>
        {/* mouth */}
        {mood === "talking" ? (
          <ellipse className="buddy-mouth-talk" cx="60" cy="75" rx="6" ry="4" fill="#ea4335" stroke="#1e1e1e" strokeWidth="2" />
        ) : mood === "thinking" ? (
          <path d="M54 76 H66" stroke="#1e1e1e" strokeWidth="3" strokeLinecap="round" />
        ) : mood === "oops" ? (
          <path d="M53 78 Q60 72 67 78" stroke="#1e1e1e" strokeWidth="3" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M52 73 Q60 81 68 73" stroke="#1e1e1e" strokeWidth="3" strokeLinecap="round" fill={happy ? "#ea4335" : "none"} />
        )}
        {/* arms: drawn over the body so a hand can reach the chin. Pivots: left (22,74), right (98,74). */}
        <g className="buddy-arm-l">
          <g>
            <path d="M22 74 Q10 80 10 93" stroke="#1e1e1e" strokeWidth="9" strokeLinecap="round" fill="none" />
            <path d="M22 74 Q10 80 10 93" stroke="#34a853" strokeWidth="5" strokeLinecap="round" fill="none" />
            <circle cx="10" cy="96" r="7" fill="#34a853" stroke="#1e1e1e" strokeWidth="2.5" />
          </g>
        </g>
        <g className="buddy-arm-r">
          <g>
            <path d="M98 74 Q110 80 110 93" stroke="#1e1e1e" strokeWidth="9" strokeLinecap="round" fill="none" />
            <path d="M98 74 Q110 80 110 93" stroke="#f9ab00" strokeWidth="5" strokeLinecap="round" fill="none" />
            <g className="buddy-finger">
              <path d="M110 96 L115.3 105.7" stroke="#1e1e1e" strokeWidth="7.5" strokeLinecap="round" />
              <path d="M110 96 L115.3 105.7" stroke="#f9ab00" strokeWidth="3.5" strokeLinecap="round" />
            </g>
            <circle cx="110" cy="96" r="7" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2.5" />
          </g>
        </g>
      </g>
      {/* thinking dots */}
      {mood === "thinking" && (
        <g className="buddy-think">
          <circle cx="100" cy="22" r="4" fill="#4285f4" stroke="#1e1e1e" strokeWidth="1.5" />
          <circle cx="110" cy="12" r="5" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="1.5" />
          <circle cx="104" cy="0" r="6" fill="#34a853" stroke="#1e1e1e" strokeWidth="1.5" />
        </g>
      )}
      {happy && (
        <g className="buddy-sparkles">
          <path d="M8 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffd427" stroke="#1e1e1e" strokeWidth="1.5" />
          <path d="M108 40 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ff7daf" stroke="#1e1e1e" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}
