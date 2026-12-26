"use client";

/**
 * "Unlock: peel and slap" (board 14). When a sticker shows up that this browser hasn't seen, it pops in the middle of
 * the laptop card on a backing sheet (0–200 ms), its corner peels (200–500 ms), it arcs onto its spot on the lid
 * (500–950 ms) and lands with a slap and a 2 px lid shake (950–1300 ms), then a toast. Reduced motion: the sticker
 * simply fades in with the toast. The first visit only remembers what is already there, so nothing replays.
 */
import { useEffect, useRef, useState } from "react";
import type { BadgeKey } from "@gdg/core/modules/hub";
import { BADGE_COPY, Sticker } from "./stickers";
import { codeConfetti } from "./code-confetti";
import { toast } from "./toast";

const BIG: BadgeKey[] = ["pr_opened", "merged", "showcase"];

export function StickerUnlock({ earned, storageKey, checks }: { earned: BadgeKey[]; storageKey: string; checks: string }) {
  const [playing, setPlaying] = useState<BadgeKey | null>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const key = `hub:stickers:${storageKey}`;
  const earnedKey = earned.join(",");

  useEffect(() => {
    const t = window.setTimeout(() => {
      let seen: string[] | null = null;
      try {
        seen = JSON.parse(localStorage.getItem(key) ?? "null");
      } catch {}
      const now = earnedKey ? earnedKey.split(",") : [];
      localStorage.setItem(key, JSON.stringify(now));
      if (!Array.isArray(seen)) return;
      const fresh = now.filter((k) => !seen!.includes(k)) as BadgeKey[];
      if (fresh.length === 0) return;
      setPlaying(fresh[0]);
      for (const k of fresh.slice(1)) toast({ command: "git tag sticker", title: `New sticker: ${BADGE_COPY[k].name}`, tone: "ok" });
    }, 400);
    return () => window.clearTimeout(t);
  }, [key, earnedKey]);

  useEffect(() => {
    if (!playing || !flyer.current) return;
    const el = flyer.current;
    const card = el.closest<HTMLElement>("[data-laptop]");
    const target = card?.querySelector<HTMLElement>(`[data-sticker="${playing}"]`);
    const lid = card?.querySelector<HTMLElement>("[data-lid]");
    const done = () => {
      setPlaying(null);
      toast({ command: "git tag sticker", title: `New sticker: ${BADGE_COPY[playing].name} · see your laptop`, tone: "ok" });
      if (card && BIG.includes(playing)) codeConfetti(card);
    };
    if (!card || !target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      target?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
      const f = requestAnimationFrame(done);
      return () => cancelAnimationFrame(f);
    }
    target.style.visibility = "hidden";
    const from = el.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const s = to.width / from.width;
    const a = el.animate(
      [
        { transform: "translate(0,0) scale(0.4)", opacity: 0, offset: 0 },
        { transform: "translate(0,0) scale(1)", opacity: 1, offset: 0.15 },
        { transform: "translate(0,0) scale(1) skew(-6deg, 4deg) rotate(-4deg)", offset: 0.38 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(${(1 + s) / 2}) rotate(6deg)`, offset: 0.58 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s * 1.15})`, offset: 0.73 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, offset: 1 },
      ],
      { duration: 1300, easing: "ease-in-out", fill: "forwards" },
    );
    a.onfinish = () => {
      target.style.visibility = "";
      lid?.animate([{ transform: "translate(0,0)" }, { transform: "translate(2px,-1px)" }, { transform: "translate(-2px,1px)" }, { transform: "translate(0,0)" }], {
        duration: 220,
      });
      done();
    };
    return () => {
      a.cancel();
      target.style.visibility = "";
    };
  }, [playing]);

  if (!playing) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center" aria-hidden>
      <div ref={flyer} className="rounded-2xl border-2 border-ink bg-white p-3 shadow-[4px_4px_0_0_var(--color-ink)]">
        <Sticker k={playing} size={120} checks={checks} />
      </div>
    </div>
  );
}
