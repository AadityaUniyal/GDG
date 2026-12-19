"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { reducedMotion } from "@gdg/ui/motion/prefs";
import { cn } from "@gdg/ui/ui/cn";
import type { Reel } from "@/content/reels";

type Connection = { saveData?: boolean };

/** Responsive tiles: one on phones, two from sm, three from lg. A tile hidden by CSS never plays or downloads. */
const TILE_VISIBILITY = ["", "hidden sm:block", "hidden lg:block"];

/**
 * Muted event clips side by side, each tile cycling through its share of the reels.
 *
 * - Plays only while on screen and while the tab is visible; nothing downloads until then (preload="none").
 * - Under prefers-reduced-motion or Save-Data it shows the posters and waits for the play button.
 * - One pause/play button for the whole wall (WCAG 2.2.2: moving content longer than 5 s needs a pause). Put a
 *   <ReelToggle /> anywhere in `children`; without children the wall adds one in its top-right corner.
 * - The videos are decorative; each tile's caption is a real link to the full post.
 *
 * The tiles fill the wall's box; `children` render on top of them, so give the wall `relative` and a height.
 */
export function ReelWall({ reels, className, children }: { reels: readonly Reel[]; className?: string; children?: ReactNode }) {
  const tiles = Math.min(reels.length, TILE_VISIBILITY.length);
  const lists = Array.from({ length: tiles }, (_, t) => reels.filter((_, i) => i % tiles === t));

  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const visible = useRef(false);
  // The button toggles through this so the observer callbacks see the latest choice.
  const setUserPaused = useRef<(p: boolean) => void>(() => undefined);

  const videos = () => Array.from(root.current?.querySelectorAll("video") ?? []);
  // A tile hidden at this width has no layout box.
  const shown = (v: HTMLVideoElement) => v.getClientRects().length > 0;

  const sync = (wantPlay: boolean) => {
    let any = false;
    for (const v of videos()) {
      if (wantPlay && shown(v)) {
        v.muted = true; // set as a property too: React doesn't always write the attribute, and iOS needs it to autoplay
        v.play().then(
          () => setPlaying(true),
          () => undefined,
        );
        any = true;
      } else v.pause();
    }
    if (!any) setPlaying(false);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const saveData = (navigator as Navigator & { connection?: Connection }).connection?.saveData === true;
    // Under reduced motion or Save-Data the wall starts paused; the button reads "Play video" because nothing is playing.
    const userPaused = { current: reducedMotion() || saveData };
    const run = () => sync(visible.current && !document.hidden && !userPaused.current);

    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting;
        run();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    // Tiles appear and disappear at the sm and lg breakpoints.
    const queries = [matchMedia("(min-width: 40rem)"), matchMedia("(min-width: 64rem)")];
    for (const q of queries) q.addEventListener("change", run);
    setUserPaused.current = (p: boolean) => {
      userPaused.current = p;
      setPaused(p);
      run();
    };
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      for (const q of queries) q.removeEventListener("change", run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once; run() reads refs
  }, []);

  if (tiles === 0) return null;

  return (
    <Ctx value={{ playing, toggle: () => setUserPaused.current(playing) }}>
      <div ref={root} className={className}>
        <div className="absolute inset-0 flex gap-0.5">
          {lists.map((list, t) => (
            <Tile key={t} list={list} className={cn("relative min-w-0 flex-1", TILE_VISIBILITY[t])} autoplay={() => !paused} />
          ))}
        </div>
        {children ?? <ReelToggle className="absolute top-3 right-3 z-20" />}
      </div>
    </Ctx>
  );
}

const Ctx = createContext<{ playing: boolean; toggle: () => void }>({
  playing: false,
  toggle: () => undefined,
});

/** Pauses and resumes every clip in the surrounding ReelWall. */
export function ReelToggle({ className }: { className?: string }) {
  const { playing, toggle } = useContext(Ctx);
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 text-sm font-medium text-ink shadow-hard",
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
        {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
      </svg>
      {playing ? "Pause video" : "Play video"}
    </button>
  );
}

function Tile({ list, className, autoplay }: { list: Reel[]; className?: string; autoplay: () => boolean }) {
  const [i, setI] = useState(0);
  const reel = list[i % list.length];
  const ref = useRef<HTMLVideoElement>(null);

  // After switching clips, carry on playing if the wall is playing. `i` only grows (the clip is
  // i % length), so the check below still fires after the list wraps, and for a single clip.
  useEffect(() => {
    const v = ref.current;
    if (v && i > 0 && autoplay() && v.getClientRects().length > 0) v.play().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the clip changes
  }, [i]);

  const label = reel.instagram ? (
    <a
      href={reel.instagram}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-white px-3 text-xs font-medium text-ink underline-offset-4 hover:underline"
    >
      {reel.caption}
      <span className="sr-only"> on Instagram (opens in a new tab)</span>
    </a>
  ) : (
    <span className="inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-white px-3 text-xs font-medium text-ink">
      {reel.caption}
    </span>
  );

  return (
    <div className={className}>
      <video
        ref={ref}
        src={reel.src}
        poster={reel.poster}
        muted
        playsInline
        preload="none"
        loop={list.length === 1}
        onEnded={() => setI((n) => n + 1)}
        aria-hidden="true"
        tabIndex={-1}
        disablePictureInPicture
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute top-3 left-3 z-20">{label}</div>
    </div>
  );
}
