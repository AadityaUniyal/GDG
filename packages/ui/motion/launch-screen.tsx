"use client";

import { useEffect, useRef } from "react";
import { BuddyAvatar } from "../buddy/buddy-avatar";
import { cn } from "../ui/cn";

// One flag for the whole portal: Pass and Console are one app now, so moving between them should not replay it.
const SEEN_KEY = "gdg-launch-seen";
const RUN_MS = 1400; // blocks land → pad opens → Byte rises → bar fills
const EXIT_MS = 420; // the screen closes in on Byte, uncovering the app

const BLOCKS = ["var(--color-g-blue)", "var(--color-g-red)", "var(--color-g-green)", "var(--color-g-yellow)"];

/**
 * The launch screen ("Launchpad"): four brand-colour blocks drop into a 2×2 pad, the pad opens, Byte rises
 * out of it and waves, a code line types `gdg.launch("…")` while a four-colour bar fills, then the screen
 * shrinks into Byte and uncovers the app.
 *
 * Shown once per browser session for the whole portal. It is rendered on the server so there is no flash of the app first; a
 * tiny inline script hides it before first paint when it was already seen this session or the visitor
 * prefers reduced motion. A click or Escape skips it. It never blocks content for screen readers.
 *
 * `contained` keeps it inside its nearest positioned parent (for previews) instead of covering the window.
 */
export function LaunchScreen({ label = "GDG", once = true, contained = false }: { label?: string; once?: boolean; contained?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const seenKey = SEEN_KEY;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el.dataset.phase === "done" || reduced || (once && sessionStorage.getItem(seenKey))) {
      el.dataset.phase = "done";
      return;
    }
    let doneTimer = 0;
    let holdTimer = 0;
    let cancelled = false;
    const exit = () => {
      if (cancelled || el.dataset.phase !== "run") return;
      // Marked seen only once it has played (or been skipped). Marking it on start would let React's
      // development double-run of effects hide it immediately, and a visitor who leaves mid-intro sees it again.
      if (once) sessionStorage.setItem(seenKey, "1");
      el.dataset.phase = "exit";
      doneTimer = window.setTimeout(() => (el.dataset.phase = "done"), EXIT_MS);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exit();
    // The CSS animations start when the HTML is parsed, which can be well before React hydrates on a slow phone.
    // So leave when the colour bar has actually finished filling (plus a short hold), not RUN_MS after hydration.
    // The timer is a fallback for browsers without the Web Animations API.
    const lastSegment = el.querySelector(".launch-bar i:last-child")?.getAnimations?.()[0];
    lastSegment?.finished.then(() => (holdTimer = window.setTimeout(exit, 150)), () => {});
    const fallbackTimer = window.setTimeout(exit, RUN_MS + 600);
    el.addEventListener("click", exit);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      clearTimeout(holdTimer);
      clearTimeout(doneTimer);
      el.removeEventListener("click", exit);
      window.removeEventListener("keydown", onKey);
    };
  }, [once, seenKey]);

  // Runs while the HTML is parsed, before first paint, so a returning visitor never sees the screen.
  const gate = `(function(e){try{if(sessionStorage.getItem(${JSON.stringify(seenKey)})||matchMedia("(prefers-reduced-motion: reduce)").matches)e.dataset.phase="done"}catch(_){}})(document.currentScript.previousElementSibling)`;

  return (
    <>
      <div ref={ref} className={cn("launch", contained && "launch-contained")} data-phase="run" aria-hidden="true" suppressHydrationWarning>
        <div className="launch-pad">
          {BLOCKS.map((color, i) => (
            <span key={color} className="launch-block" style={{ "--i": i, "--c": color } as React.CSSProperties} />
          ))}
          <div className="launch-byte">
            <BuddyAvatar mood="wave" size={92} track={false} />
          </div>
        </div>
        <p className="launch-line">
          <span className="launch-type" style={{ "--n": `gdg.launch("${label}")`.length } as React.CSSProperties}>
            gdg.launch(<b>&quot;{label}&quot;</b>)
          </span>
        </p>
        <div className="launch-bar">
          {BLOCKS.map((color, i) => (
            <i key={color} style={{ "--i": i, "--c": color } as React.CSSProperties} />
          ))}
        </div>
      </div>
      {once && <script dangerouslySetInnerHTML={{ __html: gate }} />}
    </>
  );
}

/**
 * Loader for page changes and slow sections: three blocks slide around a 2×2 grid like a sliding puzzle,
 * always leaving one gap. Announced to screen readers as a status.
 */
export function BlockLoader({ size = 40, label = "Loading", className }: { size?: number; label?: string; className?: string }) {
  return (
    <span role="status" className={cn("block-loader", className)} style={{ "--s": `${size}px` } as React.CSSProperties}>
      {BLOCKS.slice(0, 3).map((color, i) => (
        <i key={color} style={{ "--i": i, "--c": color } as React.CSSProperties} />
      ))}
      <span className="sr-only">{label}</span>
    </span>
  );
}
