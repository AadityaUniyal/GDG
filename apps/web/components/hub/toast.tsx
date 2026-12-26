"use client";

/**
 * Hub toasts (board 12 · clicks speak git): short confirmations in a terminal line, above the phone bar. Anything on a
 * hub page can call `toast()`; the one <HubToaster> in the hub layout shows them. At most three at a time, each gone
 * after 4.5 s (or on its close button); they slide up 260 ms and never move with reduced motion.
 */
import { useEffect, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";

export type HubToast = { command?: string; title: string; tone?: "ok" | "error" | "info" };
type Shown = HubToast & { id: number };

const EVENT = "hub:toast";
const LIFE_MS = 4500;
let nextId = 1;

export function toast(t: HubToast) {
  window.dispatchEvent(new CustomEvent<HubToast>(EVENT, { detail: t }));
}

export function HubToaster() {
  const [items, setItems] = useState<Shown[]>([]);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onToast = (e: Event) => {
      const t = { ...(e as CustomEvent<HubToast>).detail, id: nextId++ };
      setItems((list) => [...list.slice(-2), t]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setItems((list) => list.filter((x) => x.id !== t.id));
      }, LIFE_MS);
      timers.add(timer);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[9.5rem] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="hub-toast pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border-2 border-ink bg-ink px-4 py-3 text-white shadow-[4px_4px_0_0_var(--color-g-green)]"
        >
          <span
            aria-hidden
            className={cn("mt-1.5 size-2 shrink-0 rounded-full", t.tone === "error" ? "bg-g-red" : t.tone === "info" ? "bg-g-blue" : "bg-g-green")}
          />
          <div className="min-w-0 flex-1 font-mono text-sm leading-snug">
            {t.command && (
              <p className="truncate text-white/60">
                <span className="text-g-green">$</span> {t.command}
              </p>
            )}
            <p className="break-words">{t.title}</p>
          </div>
          <button
            type="button"
            onClick={() => setItems((list) => list.filter((x) => x.id !== t.id))}
            className="-m-1 grid size-8 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss"
          >
            <span aria-hidden>×</span>
          </button>
        </div>
      ))}
    </div>
  );
}
