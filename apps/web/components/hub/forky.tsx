"use client";

/**
 * Forky in motion (board "ZERO2PR · Hub elements", section 03 storyboards, 07 motion rules, 12 "Click Pixel = a tip").
 *
 * - Idle: 3% breathe over 3.2 s and a blink every 4–6 s (each Forky gets its own period, so a page never blinks in
 *   sync). Only when `loop` is on: the board allows one loop on screen.
 * - Hello: hover or tap, 500 ms tilt with the ear rings spinning 180°. Restarts from the start on a second tap.
 * - Mood change: 420 ms squash, hop and land; the face swaps mid-air at 220 ms and the prop pops in with a spring.
 * - Moments: celebrate (900 ms jump, 12 confetti pieces gone by 1.4 s) and check-failed (360 ms ±8 px shake) play once
 *   per visit, then Forky settles on the pose.
 * - Ambient loops for sleepy (Z's, 2.4 s), listening (waves, 1.2 s) and typing (bubble bob) ride on `loop` too.
 * - Tips: with `tips`, Forky is a button; each click does the hello and types the next tip into a speech bubble.
 * Every loop pauses while the tab is hidden; with reduced motion Forky shows the end pose with its prop, and nothing moves.
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ForkyArt, FORKY_VIEWBOX, type ForkyMood, type ForkyPose } from "./forky-art";
import { bindVisibility } from "./motion";

export type { ForkyMood, ForkyPose };

const HOP_SWAP_MS = 220;
const HOP_MS = 420;
const CELEBRATE_MS = 1400; // the jump is 900 ms; confetti is gone by 1.4 s
const SHAKE_MS = 360;
const TYPE_MS = 32; // tip typing speed per character (the board doesn't set one; the wordmark types at 70 ms)
const TIP_HIDE_MS = 7000;

const CONFETTI = ["#4285f4", "#ea4335", "#ffd427", "#34a853"];

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduce(cb: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduce, () => window.matchMedia(REDUCE).matches, () => false);
}

/** A stable number from a string, for per-instance timing that is the same on server and client. */
function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Plays a one-off moment once per visit (tab session) for the given key. */
function claimOnce(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    // Private mode or storage off: still play, just not deduplicated.
  }
  return true;
}

export function Forky({
  mood = "happy",
  pose = "head",
  size = 160,
  title,
  className,
  loop = false,
  hello = true,
  tips,
  momentKey,
}: {
  mood?: ForkyMood;
  pose?: ForkyPose;
  /** Width in px; the height follows the pose. */
  size?: number;
  /** Accessible name. Without it (and without tips) Forky is decorative. */
  title?: string;
  className?: string;
  /** Idle breathing, blinking and the mood's ambient loop. `true` runs until hidden; a number stops after that many cycles. */
  loop?: boolean | number;
  /** Tilt hello on hover and tap. */
  hello?: boolean;
  /** Per-page tips (organiser-edited, no AI). Makes Forky a button that types the next tip on each click. */
  tips?: string[];
  /** Scopes the once-per-visit moments (celebrate, check failed), e.g. "home-rank". Without it, moments don't play. */
  momentKey?: string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<ForkyMood>(mood);
  const [hopping, setHopping] = useState(false);
  const [helloRun, setHelloRun] = useState(0);
  const [moment, setMoment] = useState<"celebrate" | "shake" | null>(null);
  const [tip, setTip] = useState<{ text: string; typed: number } | null>(null);
  const tipIndex = useRef(0);
  useEffect(() => {
    bindVisibility();
  }, []);

  // Mood change: squash, hop, swap the face mid-air, land. The new mood is noticed while rendering (React's "adjust
  // state when a prop changes" pattern); timers then swap the face at 220 ms and land at 420 ms. Each timer belongs to
  // its effect, so a second change mid-hop restarts cleanly (interruptible).
  const [target, setTarget] = useState<ForkyMood>(mood);
  if (mood !== target) {
    setTarget(mood);
    if (reduce) setShown(mood);
    else setHopping(true);
  }
  useEffect(() => {
    if (!hopping) return;
    const swap = window.setTimeout(() => setShown(target), HOP_SWAP_MS);
    const land = window.setTimeout(() => setHopping(false), HOP_MS);
    return () => {
      window.clearTimeout(swap);
      window.clearTimeout(land);
    };
  }, [hopping, target]);

  // Moments: once per visit, only where the page opted in with a key. Claimed in a timer callback so React's dev
  // double-run doesn't spend the claim on an effect it throws away.
  useEffect(() => {
    if (!momentKey || reduce) return;
    const t = window.setTimeout(() => {
      if (shown === "celebrate" && claimOnce(`forky:celebrate:${momentKey}`)) setMoment("celebrate");
      else if (shown === "ci-failed" && claimOnce(`forky:shake:${momentKey}`)) setMoment("shake");
    }, 0);
    return () => window.clearTimeout(t);
  }, [shown, momentKey, reduce]);
  useEffect(() => {
    if (!moment) return;
    const end = window.setTimeout(() => setMoment(null), moment === "celebrate" ? CELEBRATE_MS : SHAKE_MS);
    return () => window.clearTimeout(end);
  }, [moment]);

  // The tip bubble types one character at a time, then hides after a while.
  useEffect(() => {
    if (!tip) return;
    if (tip.typed < tip.text.length) {
      const t = window.setTimeout(() => setTip({ ...tip, typed: tip.typed + 1 }), TYPE_MS);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setTip(null), TIP_HIDE_MS);
    return () => window.clearTimeout(t);
  }, [tip]);

  const sayHello = () => {
    if (hello && !reduce) setHelloRun((n) => n + 1);
  };
  const nextTip = () => {
    sayHello();
    if (!tips?.length) return;
    const text = tips[tipIndex.current % tips.length];
    tipIndex.current += 1;
    setTip({ text, typed: reduce ? text.length : 0 });
  };

  const { box, ratio } = FORKY_VIEWBOX[pose];
  const seed = hash(id + mood);
  const cycles = typeof loop === "number" ? String(loop) : "infinite";
  const style = {
    width: size,
    height: Math.round(size * ratio),
    "--forky-blink": `${4 + (seed % 2001) / 1000}s`,
    "--forky-loops": cycles,
  } as React.CSSProperties;

  const classes = [
    "forky",
    pose === "peek" ? "forky-peek" : "",
    loop && !reduce ? "forky-loop" : "",
    hopping ? "forky-hop" : "",
    moment === "celebrate" ? "forky-celebrate" : "",
    moment === "shake" ? "forky-shake" : "",
    helloRun ? (helloRun % 2 ? "forky-hello-a" : "forky-hello-b") : "",
  ]
    .filter(Boolean)
    .join(" ");

  const art = (
    <svg viewBox={box} className={classes} style={style} data-mood={shown} role={title && !tips ? "img" : undefined} aria-hidden={title || tips ? undefined : true}>
      {title && !tips ? <title>{title}</title> : null}
      <ForkyArt mood={shown} pose={pose} blink={Boolean(loop) && !reduce} propKey={`${shown}-${hopping}`} />
    </svg>
  );

  const confetti =
    moment === "celebrate" ? (
      <span className="forky-confetti" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={
              {
                background: CONFETTI[i % 4],
                "--dx": `${Math.round(Math.cos((i / 12) * Math.PI * 2) * (40 + (i % 3) * 14))}px`,
                "--dy": `${-60 - (i % 4) * 14}px`,
                "--spin": `${(i % 2 ? 1 : -1) * (180 + i * 30)}deg`,
                animationDelay: `${200 + (i % 3) * 30}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
    ) : null;

  const bubble = tip ? (
    <span className="forky-tip" role="status">
      <span className="forky-tip-label">Forky&apos;s tip</span>
      {tip.text.slice(0, tip.typed)}
      {tip.typed < tip.text.length && <span className="forky-caret" aria-hidden />}
    </span>
  ) : null;

  if (tips?.length) {
    return (
      <span className={`forky-wrap ${className ?? ""}`}>
        <button type="button" onClick={nextTip} onPointerEnter={sayHello} className="forky-button" aria-label={title ? `${title}: show a tip` : "Forky: show a tip"}>
          {art}
        </button>
        {confetti}
        {bubble}
      </span>
    );
  }
  return (
    <span className={`forky-wrap ${className ?? ""}`} onPointerEnter={sayHello} onClick={sayHello}>
      {art}
      {confetti}
    </span>
  );
}
