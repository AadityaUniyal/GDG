import type { CSSProperties, ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { DotsMotif, HalfDiscMotif, SlashesMotif, StarMotif } from "@gdg/ui/ui/illustrations";
import { Byte3D } from "../three/byte-3d";
import { CodeWindow } from "./code-window";

/**
 * The hero's right-hand composition: 3D Byte (with its four orbiting brand blocks) as the centrepiece, a live code
 * window behind it and brand shapes around. Byte falls back to the 2D drawing where 3D isn't suitable (byte-3d.tsx).
 * Three motion layers per piece, each on its own CSS property so they never fight:
 *   .parallax (transform)  — shifts against the cursor by --depth (set by PointerSection)
 *   .pop-in   (scale)      — pops in on load, staggered by --d
 *   .animate-float (translate) — idles up and down
 * The whole collage also drifts up as the hero scrolls away (.scroll-drift).
 * Decorative only (aria-hidden). Shown from lg up; phones get <HeroByteMobile />.
 */
function Layer({ depth, delay, className, children }: { depth: number; delay: number; className: string; children: ReactNode }) {
  return (
    <div className={cn("parallax absolute", className)} style={{ "--depth": depth } as CSSProperties}>
      <div className="pop-in" style={{ "--d": `${delay}ms` } as CSSProperties}>
        {children}
      </div>
    </div>
  );
}

export function HeroCollage() {
  return (
    <div aria-hidden="true" className="scroll-drift relative hidden h-[500px] lg:block">
      <Layer depth={2.4} delay={500} className="top-6 left-10">
        <StarMotif size={64} className="animate-float [animation-delay:-4s]" />
      </Layer>

      <Layer depth={0.6} delay={200} className="bottom-10 left-0">
        <CodeWindow className="w-[340px] -rotate-3" />
      </Layer>

      {/* Byte sits above the code window; pointer-events only on Byte, so the stickers stay decorative. */}
      <div className="parallax absolute -inset-x-6 inset-y-0" style={{ "--depth": 0.4 } as CSSProperties}>
        <div className="pop-in size-full" style={{ "--d": "300ms" } as CSSProperties}>
          <Byte3D className="size-full" />
        </div>
      </div>

      <Layer depth={2} delay={650} className="right-0 bottom-28">
        <div className="animate-float [animation-delay:-1s]">
          <SlashesMotif />
        </div>
      </Layer>

      <Layer depth={1.2} delay={750} className="bottom-6 left-12">
        <HalfDiscMotif size={96} className="animate-float [animation-delay:-3s]" />
      </Layer>

      <Layer depth={2.8} delay={850} className="right-24 bottom-4">
        <div className="animate-float [animation-delay:-5s]">
          <DotsMotif colors={["#4285f4", "#ea4335", "#f9ab00"]} />
        </div>
      </Layer>

      <Layer depth={3.2} delay={950} className="top-[112px] right-2">
        <span className="block rotate-6 rounded-full border-2 border-ink bg-g-yellow-ht px-4 py-1.5 font-mono text-sm font-medium shadow-hard">
          #GDGOnCampus
        </span>
      </Layer>
      <Layer depth={2.2} delay={1050} className="bottom-[96px] left-[220px]">
        <span className="block -rotate-6 rounded-full border-2 border-ink bg-g-red-ht px-4 py-1.5 text-sm font-medium shadow-hard">
          open to every student
        </span>
      </Layer>
    </div>
  );
}

/** Phones and tablets: Byte on its own under the headline card (the full collage needs a wide screen). */
export function HeroByteMobile() {
  return <Byte3D className="pop-in mx-auto h-80 w-full max-w-sm lg:hidden" camera={9.5} />;
}
