"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { HubIcon, type HubIconName } from "./icons";

export type HubTab = { key: string; label: string; short?: string; icon: HubIconName; href: string; count?: number };

function useCurrent(tabs: HubTab[]) {
  const path = usePathname();
  const [home, ...rest] = tabs;
  return rest.find((t) => path === t.href || path.startsWith(`${t.href}/`))?.key ?? home?.key;
}

/**
 * "Tabs are a branch" (board section 04). On wide screens the sections sit on one git line and the active tab is
 * the HEAD commit: a green node slides along the rail to it (a CSS translate, so nothing reflows). The red count is
 * open work for you. On phones the same sections move to a bottom bar in thumb reach (`HubBottomBar`).
 */
export function HubTabs({ tabs }: { tabs: HubTab[] }) {
  const current = useCurrent(tabs);
  const listRef = useRef<HTMLUListElement>(null);
  const [head, setHead] = useState<{ x: number; ready: boolean }>({ x: 0, ready: false });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = () => {
      const el = list.querySelector<HTMLElement>(`[data-key="${current}"]`);
      if (el) setHead({ x: el.offsetLeft + el.offsetWidth / 2, ready: true });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [current]);

  return (
    <nav aria-label="Hub sections" className="-mx-4 hidden overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:block">
      <div className="relative w-max">
        <ul ref={listRef} className="flex w-max gap-1">
          {tabs.map((t) => {
            const active = t.key === current;
            return (
              <li key={t.key} data-key={t.key} className="relative pb-5">
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-4 text-sm font-medium whitespace-nowrap transition-[background-color,translate,box-shadow,color] duration-150 active:scale-[0.96]",
                    active
                      ? "border-ink bg-ink text-white"
                      : "border-transparent hover:-translate-y-0.5 hover:border-ink hover:bg-white hover:shadow-[3px_3px_0_0_var(--color-ink)]",
                  )}
                >
                  <HubIcon name={t.icon} size={16} />
                  {t.label}
                  {t.count ? (
                    <span className={cn("grid min-w-5 place-items-center rounded-full px-1.5 font-mono text-xs tabular-nums pop-in", active ? "bg-white text-ink" : "bg-g-red text-white")}>
                      {t.count}
                      <span className="sr-only"> open</span>
                    </span>
                  ) : null}
                </Link>
                {/* A commit on the rail under every tab. */}
                <span aria-hidden className="absolute bottom-[3px] left-1/2 size-3 -translate-x-1/2 rounded-full border-2 border-ink bg-white" />
              </li>
            );
          })}
        </ul>
        {/* The rail itself, and HEAD. */}
        <span aria-hidden className="pointer-events-none absolute inset-x-2 bottom-[8px] h-0.5 rounded-full bg-ink" />
        <span
          aria-hidden
          className={cn("hub-head pointer-events-none absolute bottom-0 left-0 size-[18px] rounded-full border-2 border-ink bg-g-green ring-4 ring-g-green/30", !head.ready && "opacity-0")}
          style={{ translate: `${head.x - 9}px 0` }}
        />
      </div>
    </nav>
  );
}

/**
 * Phone navigation (board section 04): a bottom bar in thumb reach. The active item gets a pastel pill that grows
 * from its icon. Up to four sections show; the rest sit behind "More".
 */
export function HubBottomBar({ tabs }: { tabs: HubTab[] }) {
  const current = useCurrent(tabs);
  const shown = tabs.length <= 5 ? tabs : tabs.slice(0, 4);
  const more = tabs.length <= 5 ? [] : tabs.slice(4);
  const moreActive = more.some((t) => t.key === current);
  const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium";
  return (
    <nav aria-label="Hub sections" className="fixed inset-x-3 bottom-3 z-40 md:hidden">
      <ul className="flex items-stretch gap-1 rounded-[1.5rem] border-2 border-ink bg-white p-1.5 shadow-[4px_4px_0_0_var(--color-ink)]">
        {shown.map((t) => {
          const active = t.key === current;
          return (
            <li key={t.key} className="flex flex-1">
              <Link href={t.href} aria-current={active ? "page" : undefined} className={cn(item, "relative")}>
                {active && <span aria-hidden className="absolute inset-0 rounded-2xl border-2 border-ink bg-g-green-pastel pop-in" />}
                <span className="relative">
                  <HubIcon name={t.icon} size={20} />
                  {t.count ? <span aria-hidden className="absolute -top-1 -right-2 size-2.5 rounded-full border border-white bg-g-red" /> : null}
                </span>
                <span className="relative">{t.short ?? t.label}</span>
              </Link>
            </li>
          );
        })}
        {more.length > 0 && (
          <li className="flex flex-1">
            <details className="group relative flex flex-1">
              <summary className={cn(item, "relative cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
                {moreActive && <span aria-hidden className="absolute inset-0 rounded-2xl border-2 border-ink bg-g-green-pastel" />}
                <span className="relative">
                  <HubIcon name="more" size={20} />
                </span>
                <span className="relative">More</span>
              </summary>
              <ul className="drop-in absolute right-0 bottom-full mb-3 w-48 space-y-1 rounded-2xl border-2 border-ink bg-white p-2 shadow-[4px_4px_0_0_var(--color-ink)]">
                {more.map((t) => (
                  <li key={t.key}>
                    <Link
                      href={t.href}
                      aria-current={t.key === current ? "page" : undefined}
                      className={cn("flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium", t.key === current ? "bg-g-green-pastel" : "hover:bg-off-white")}
                    >
                      <HubIcon name={t.icon} size={18} />
                      {t.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        )}
      </ul>
    </nav>
  );
}
