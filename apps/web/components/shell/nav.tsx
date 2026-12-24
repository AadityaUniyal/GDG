"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { Icon, type IconName } from "../icons";

type Item = { href: string; label: string; icon: IconName; tone: string; primary?: boolean };

/**
 * Each section wears its Launchpad colour role (packages/ui/ui/roles.ts) in the rail tile and page header:
 * blue = Learn (tickets, events), yellow = Celebrate (badges, certificates), green = Build (profile and portfolio).
 * Home and Byte are neutral.
 */
export const NAV: Item[] = [
  { href: "/app", label: "Home", icon: "home", tone: "bg-white", primary: true },
  { href: "/app/tickets", label: "Tickets", icon: "ticket", tone: "bg-g-blue-pastel", primary: true },
  { href: "/app/events", label: "Events", icon: "calendar", tone: "bg-g-blue-pastel" },
  { href: "/app/badges", label: "Badges", icon: "medal", tone: "bg-g-yellow-pastel", primary: true },
  { href: "/app/certificates", label: "Certificates", icon: "scroll", tone: "bg-g-yellow-pastel" },
  { href: "/app/profile", label: "Profile", icon: "user", tone: "bg-g-green-pastel", primary: true },
  { href: "/app/projects", label: "Projects", icon: "rocket", tone: "bg-g-green-pastel" },
  { href: "/app/teammates", label: "Teammates", icon: "users", tone: "bg-g-blue-pastel" },
  { href: "/app/byte", label: "Ask Byte", icon: "bot", tone: "bg-white", primary: true },
];

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);
}

export function RailNav() {
  return <RailNavList pathname={usePathname()} />;
}

/** Rendered on its own (pathname "") as the Suspense fallback while the URL streams in. */
export function RailNavList({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Member" className="mt-6 flex flex-col gap-1">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex min-h-11 items-center gap-3 rounded-2xl border-2 px-2 py-1 font-medium transition-colors",
              // The current page is a sticker in its own colour (the same as its header banner), not a black pill.
              active ? cn("border-ink shadow-[2px_2px_0_var(--color-ink)]", item.tone === "bg-white" ? "bg-off-white" : item.tone) : "border-transparent hover:bg-off-white",
            )}
          >
            {/* Icon tiles are filled, not outlined: only the current page carries the ink outline, so it stands out. */}
            <span className={cn("grid size-9 place-items-center rounded-xl text-ink ring-1 ring-ink/15 transition-transform group-hover:-rotate-6", active ? "bg-white" : item.tone)}>
              <Icon name={item.icon} size={18} />
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Phones: the most-used sections as a bottom tab bar, plus "More" for the rest (events, certificates, projects,
 * teammates). Without it those pages had no way in on a phone.
 */
export function TabBar() {
  return <TabBarList pathname={usePathname()} />;
}

const TAB = "flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium";

export function TabBarList({ pathname }: { pathname: string }) {
  const more = NAV.filter((i) => !i.primary);
  return (
    <nav aria-label="Member" className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border-2 border-ink bg-white/95 p-1.5 shadow-hard backdrop-blur lg:hidden">
      <ul className="grid grid-cols-6">
        {NAV.filter((i) => i.primary).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(TAB, active && "bg-ink text-white")}>
                <Icon name={item.icon} size={20} />
                {item.label.replace("Ask ", "")}
              </Link>
            </li>
          );
        })}
        <li>
          {/* Keyed on the path so the menu closes after navigating. */}
          <MoreMenu key={pathname} items={more} pathname={pathname} />
        </li>
      </ul>
    </nav>
  );
}

function MoreMenu({ items, pathname }: { items: Item[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = items.some((i) => isActive(pathname, i.href));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={ref}>
      {open && (
        <ul id={menuId} className="pop-in absolute right-1.5 bottom-[calc(100%+10px)] w-56 rounded-3xl border-2 border-ink bg-white p-1.5 shadow-hard">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex min-h-11 items-center gap-3 rounded-2xl px-2 py-1.5 font-medium", active ? "bg-ink text-white" : "hover:bg-off-white")}
                >
                  <span className={cn("grid size-8 place-items-center rounded-xl text-ink ring-1 ring-ink/15", item.tone)}>
                    <Icon name={item.icon} size={16} />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className={cn(TAB, (open || current) && "bg-ink text-white")}
      >
        <Icon name="more" size={20} />
        More
      </button>
    </div>
  );
}
