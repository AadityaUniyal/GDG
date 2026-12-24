"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@gdg/ui/ui/cn";

export type HubTab = { key: string; label: string; href: string; count?: number };

/** The hub's sections as links (each is its own page). The strip scrolls sideways on phones. */
export function HubTabs({ tabs }: { tabs: HubTab[] }) {
  const path = usePathname();
  const [home, ...rest] = tabs;
  const current = rest.find((t) => path === t.href || path.startsWith(`${t.href}/`))?.key ?? home?.key;
  return (
    <nav aria-label="Hub sections" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex w-max gap-2 py-1">
        {tabs.map((t) => {
          const active = t.key === current;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-4 text-sm font-medium whitespace-nowrap transition-[background-color,translate,box-shadow] duration-150",
                  active ? "border-ink bg-ink text-white shadow-[3px_3px_0_0_var(--color-g-green)]" : "border-ink bg-white hover:-translate-y-0.5 hover:bg-off-white",
                )}
              >
                {t.label}
                {t.count ? (
                  <span className={cn("rounded-full px-1.5 font-mono text-xs tabular-nums", active ? "bg-white text-ink" : "bg-g-red text-white")}>{t.count}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
