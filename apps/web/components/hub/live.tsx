"use client";

/**
 * Keeping hub pages current without a reload (board 05 live states, 06 leaderboard, 07 motion):
 * - RefreshEvery: re-renders the page from the server on an interval while the tab is visible, and on coming back to it.
 * - RefreshAt: re-renders at given moments (a session opening, going live, ending), so states flip on time.
 * - UpdatedAgo: "Updated 2 min ago" for the last server render.
 * - FlipList: rows that change place glide to their new spot (FLIP with the Web Animations API, transform only).
 */
import { useRouter } from "next/navigation";
import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from "react";

const MAX_TIMEOUT = 2_147_483_647; // setTimeout's ceiling (~24.8 days)

export function RefreshEvery({ ms }: { ms: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (document.hidden) return;
      last = Date.now();
      router.refresh();
    };
    const id = setInterval(tick, ms);
    const onShow = () => {
      if (!document.hidden && Date.now() - last > ms) tick();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [ms, router]);
  return null;
}

/** `at` is a list of ISO times; the page re-renders a moment after each one that is still ahead. */
export function RefreshAt({ at }: { at: string[] }) {
  const router = useRouter();
  const key = at.join(",");
  useEffect(() => {
    const now = Date.now();
    const ids = key
      .split(",")
      .filter(Boolean)
      .map((iso) => new Date(iso).getTime() - now + 1000)
      .filter((wait) => wait > 0 && wait < MAX_TIMEOUT)
      .map((wait) => setTimeout(() => router.refresh(), wait));
    return () => ids.forEach(clearTimeout);
  }, [key, router]);
  return null;
}

function agoLabel(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return `${h} h ago`;
}

export function UpdatedAgo({ at, className }: { at: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [at]);
  return (
    <span className={className} suppressHydrationWarning>
      Updated {now === null ? "just now" : agoLabel(now - new Date(at).getTime())}
    </span>
  );
}

/**
 * Wraps a list whose children each carry a `data-flip` key. When a re-render moves a row, it slides from its old place
 * (420 ms, ease-out); rows that are new fade in. Reduced motion: rows jump straight to their place.
 */
export function FlipList({ children, as: Tag = "ol", ...rest }: { children: ReactNode; as?: "ol" | "ul" } & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  const tops = useRef<Map<string, number> | null>(null);
  const signature = Children.toArray(children)
    .map((c) => (isValidElement(c) ? String(c.key) : ""))
    .join("|");

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const rows = [...list.querySelectorAll<HTMLElement>(":scope > [data-flip]")];
    const next = new Map(rows.map((el) => [el.dataset.flip!, el.offsetTop]));
    const prev = tops.current;
    tops.current = next;
    if (!prev || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of rows) {
      const before = prev.get(el.dataset.flip!);
      if (before === undefined) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
        continue;
      }
      const dy = before - el.offsetTop;
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }
  }, [signature]);

  return (
    <Tag ref={ref as Ref<HTMLOListElement>} {...rest}>
      {children}
    </Tag>
  );
}
