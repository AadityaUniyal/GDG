"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { AppLink } from "@gdg/ui/ui/button";
import { cn } from "@gdg/ui/ui/cn";

type Items = readonly { href: string; label: string }[];

/**
 * The site's links behind a "Menu" button on phones. Closes on navigation, Escape and a tap outside.
 * Reading the URL must sit inside Suspense (pages are prerendered); the fallback is the same menu without the
 * current-page highlight, so the button works in the static shell too.
 */
export function PhoneMenu({ items }: { items: Items }) {
  return (
    <Suspense fallback={<Menu items={items} pathname={null} />}>
      <MenuAtPath items={items} />
    </Suspense>
  );
}

function MenuAtPath({ items }: { items: Items }) {
  const pathname = usePathname();
  // Keyed on the path so a navigation resets it closed.
  return <Menu key={pathname} items={items} pathname={pathname} />;
}

function Menu({ items, pathname }: { items: Items; pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={root} className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full border-2 border-ink bg-white"
      >
        <span className="sr-only">{open ? "Close menu" : "Menu"}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <ul
        id={id}
        hidden={!open}
        className="drop-in absolute inset-x-3 top-[calc(100%+8px)] rounded-[1.5rem] border-2 border-ink bg-white p-2 shadow-hard-lg"
      >
        {items.map((item) => {
          const current = pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn("flex min-h-12 items-center rounded-2xl px-4 text-lg font-medium", current ? "bg-g-blue-pastel" : "hover:bg-off-white")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
        {/* GDG Pass is another app on this domain, so AppLink (a full page load). */}
        <li className="mt-1 sm:hidden">
          <AppLink href="/dashboard" variant="primary" size="lg" className="w-full">
            Dashboard
          </AppLink>
        </li>
      </ul>
    </div>
  );
}
