"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { Byte3D } from "../three/byte-3d";
import { blendPose, LAYOUTS, POSES, type BlockLayout } from "../three/byte-poses";

const CHAPTERS = [
  {
    key: "learn",
    kicker: "01 · Learn",
    title: "Learn something new",
    body: "Workshops, talks and study jams on Android, Web, Cloud and AI, often taught by students one or two years ahead of you.",
    dot: "bg-g-blue",
    tone: "bg-g-blue-pastel",
  },
  {
    key: "build",
    kicker: "02 · Build",
    title: "Build it with friends",
    body: "Hackathons and team projects where you turn what you learned into something that runs, with mentors around when you get stuck.",
    dot: "bg-g-green",
    tone: "bg-g-green-pastel",
  },
  {
    key: "ship",
    kicker: "03 · Ship",
    title: "Ship it and show it",
    body: "Share what you made at DevFest and community events, and collect badges and certificates in your GDG Pass along the way.",
    dot: "bg-g-yellow",
    tone: "bg-g-yellow-pastel",
  },
] as const;

const KEYS = ["learn", "build", "ship"] as const;
const ease = (x: number) => x * x * (3 - 2 * x);

/** Scroll progress 0..1 → chapter position 0..2, holding on each chapter and moving between them. */
function chapterAt(p: number) {
  // Holds: 0 on [0, .22], 1 on [.42, .58], 2 on [.78, 1]; eased moves in between.
  if (p < 0.22) return 0;
  if (p < 0.42) return ease((p - 0.22) / 0.2);
  if (p < 0.58) return 1;
  if (p < 0.78) return 1 + ease((p - 0.58) / 0.2);
  return 2;
}

function blendLayout(a: BlockLayout, b: BlockLayout, t: number): BlockLayout {
  const mix = (x: readonly number[], y: readonly number[]) => x.map((v, i) => v + (y[i] - v) * t) as [number, number, number];
  return a.map((blk, i) => ({ pos: mix(blk.pos, b[i].pos), rot: mix(blk.rot, b[i].rot), scale: mix(blk.scale, b[i].scale) }));
}

/**
 * "Byte's journey": a pinned scroll story. The section is three screens tall; its inner stage sticks to the
 * viewport while 3D Byte and the four brand blocks move from Learn (a stack of books) to Build (a tower) to Ship
 * (the launch pad), and the copy beside it changes chapter. Without 3D the 2D Byte stays and the copy still steps.
 */
export function ByteJourney() {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      progress.current = p;
      el.style.setProperty("--journey", p.toFixed(4));
      setChapter(Math.round(chapterAt(p)));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update); // first measure on the next frame, not during the effect
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Read by the 3D model every frame: no React re-render per scroll tick.
  const story = useCallback(() => {
    const c = chapterAt(progress.current);
    const i = Math.min(1, Math.floor(c));
    const t = c - i;
    return {
      pose: blendPose(POSES[KEYS[i]], POSES[KEYS[i + 1]], t),
      layout: blendLayout(LAYOUTS[KEYS[i]], LAYOUTS[KEYS[i + 1]], t),
      spin: Math.sin(t * Math.PI) * 0.9, // a playful turn while moving between chapters
    };
  }, []);

  return (
    <section ref={section} aria-labelledby="journey" className="relative h-[300vh] bg-white">
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-60" />
        {/* progress bar along the top, filling as the story scrolls */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 origin-left bg-ink" style={{ transform: "scaleX(var(--journey, 0))" }} />

        <div className="relative mx-auto grid w-full max-w-6xl flex-1 grid-rows-[minmax(0,1fr)_auto] items-center gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-1 lg:py-16">
          <div className="order-2 lg:order-1">
            <MonoLabel>{"// Byte's journey"}</MonoLabel>
            <h2 id="journey" className="mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
              From first workshop to <span className="marker">shipped</span>
            </h2>

            <div className="relative mt-6 min-h-[11rem] sm:min-h-[9.5rem]">
              {CHAPTERS.map((ch, i) => (
                <div
                  key={ch.key}
                  aria-hidden={i !== chapter}
                  className={cn(
                    // The old chapter leaves quickly and the new one waits for it, so the two never sit on top of each other.
                    "absolute inset-0 transition-[opacity,translate] ease-out",
                    i === chapter
                      ? "translate-y-0 opacity-100 delay-200 duration-400"
                      : cn("pointer-events-none opacity-0 duration-150", i < chapter ? "-translate-y-4" : "translate-y-4"),
                  )}
                >
                  <span className={cn("inline-block rounded-full border-2 border-ink px-3 py-1 font-mono text-xs uppercase", ch.tone)}>{ch.kicker}</span>
                  <p className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">{ch.title}</p>
                  <p className="mt-2 max-w-md leading-relaxed text-ink-muted">{ch.body}</p>
                </div>
              ))}
            </div>

            {/* Chapter steps: also the text alternative for the animation. */}
            <ol className="mt-4 flex gap-2" aria-label="Chapters">
              {CHAPTERS.map((ch, i) => (
                <li key={ch.key} aria-current={i === chapter ? "step" : undefined} className="flex items-center gap-2">
                  <span className={cn("block h-3 rounded-full border-2 border-ink transition-[width] duration-300", i === chapter ? `w-10 ${ch.dot}` : "w-3 bg-white")} />
                  <span className="sr-only">{ch.title}</span>
                </li>
              ))}
            </ol>
          </div>

          <Byte3D story={story} camera={9} className="order-1 h-full min-h-0 lg:order-2" />
        </div>
      </div>
    </section>
  );
}
