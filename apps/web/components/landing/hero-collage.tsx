import type { CSSProperties, ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { HalfDiscMotif, StarMotif } from "@gdg/ui/ui/illustrations";
import { Byte3D } from "../three/byte-3d";

/**
 * The hero's right-hand composition: 3D Byte on a round stage, its four brand blocks orbiting along a dashed ring.
 * Byte owns the middle of the box; the blocks orbit through roughly the middle band (y 30–70%), so every sticker and
 * shape sits in a corner where nothing passes through it. Byte falls back to the 2D drawing where 3D isn't suitable.
 * Motion layers per piece, each on its own CSS property so they never fight:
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
      {/* The stage: a disc behind Byte and the dashed path the blocks orbit along. Centred where Byte stands. */}
      <Layer depth={0.25} delay={120} className="top-[124px] left-1/2 -ml-[150px]">
        <div className="size-[300px] rounded-full border-2 border-ink bg-white/70 shadow-hard-lg" />
      </Layer>
      <Layer depth={0.3} delay={220} className="top-[240px] left-1/2 -ml-[180px]">
        <div className="h-[100px] w-[360px] rounded-[50%] border-2 border-dashed border-ink/40" />
      </Layer>

      {/* Byte. The canvas spans the box; pointer events only reach Byte, so the stickers stay decorative. */}
      <div className="parallax absolute -inset-x-6 inset-y-0" style={{ "--depth": 0.4 } as CSSProperties}>
        <div className="pop-in size-full" style={{ "--d": "300ms" } as CSSProperties}>
          <Byte3D className="size-full" />
        </div>
      </div>

      {/* Corners only: nothing orbits through them. */}
      <Layer depth={2.4} delay={500} className="top-4 left-4">
        <StarMotif size={60} className="animate-float [animation-delay:-4s]" />
      </Layer>
      <Layer depth={3} delay={700} className="top-8 right-0">
        <span className="block rotate-6 rounded-full border-2 border-ink bg-g-yellow-ht px-4 py-1.5 font-mono text-sm font-medium shadow-hard">
          #GDGOnCampus
        </span>
      </Layer>
      <Layer depth={2.2} delay={850} className="bottom-2 left-0">
        <span className="block -rotate-6 rounded-full border-2 border-ink bg-g-red-ht px-4 py-1.5 text-sm font-medium shadow-hard">
          open to every student
        </span>
      </Layer>
      <Layer depth={1.4} delay={950} className="right-6 bottom-0">
        <HalfDiscMotif size={88} color="#34a853" className="animate-float [animation-delay:-2s]" />
      </Layer>
    </div>
  );
}

/** Phones and tablets: Byte on its own under the headline card (the full collage needs a wide screen). */
export function HeroByteMobile() {
  return <Byte3D className="pop-in mx-auto h-80 w-full max-w-sm lg:hidden" camera={9.5} />;
}
