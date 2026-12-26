"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Permission } from "@gdg/core/lib/auth/permissions";
import { cn } from "@gdg/ui/ui/cn";
import { CIcon, type ConsoleIconName } from "./icons";

type Item = { href: string; label: string; icon: ConsoleIconName; perm: Permission; dot: string };

export const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Pulse",
    items: [
      { href: "/admin", label: "Overview", icon: "overview", perm: "admin:access", dot: "bg-g-blue" },
      { href: "/admin/analytics", label: "Analytics", icon: "chart", perm: "analytics:read", dot: "bg-g-blue" },
    ],
  },
  {
    title: "Run events",
    items: [
      { href: "/admin/events", label: "Events", icon: "calendar", perm: "admin:access", dot: "bg-g-red" },
      { href: "/admin/certificates", label: "Certificates", icon: "scroll", perm: "certificates:manage", dot: "bg-g-red" },
      { href: "/admin/tasks", label: "Tasks", icon: "kanban", perm: "admin:access", dot: "bg-g-red" },
    ],
  },
  {
    title: "Community",
    items: [
      { href: "/admin/announcements", label: "Announcements", icon: "megaphone", perm: "announcements:manage", dot: "bg-g-yellow" },
      { href: "/admin/projects", label: "Projects", icon: "globe", perm: "events:manage", dot: "bg-g-yellow" },
      { href: "/admin/byte", label: "Byte control room", icon: "bot", perm: "buddy:manage", dot: "bg-g-yellow" },
      { href: "/admin/forky", label: "Forky control room", icon: "fork", perm: "buddy:manage", dot: "bg-g-yellow" },
    ],
  },
  {
    title: "Governance",
    items: [
      { href: "/admin/team", label: "Roles", icon: "shield", perm: "roles:manage", dot: "bg-g-green" },
      { href: "/admin/openings", label: "Openings", icon: "plus", perm: "roles:manage", dot: "bg-g-green" },
      { href: "/admin/audit", label: "Audit log", icon: "log", perm: "audit:read", dot: "bg-g-green" },
    ],
  },
];

/** The active item fills with its section's pastel, so the rail shows where you are in colour too. */
const ACTIVE: Record<string, string> = {
  "bg-g-blue": "bg-g-blue-pastel",
  "bg-g-red": "bg-g-red-pastel",
  "bg-g-yellow": "bg-g-yellow-pastel",
  "bg-g-green": "bg-g-green-pastel",
};

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export function ConsoleNav({ allowed }: { allowed: Permission[] }) {
  return <ConsoleNavList allowed={allowed} pathname={usePathname()} />;
}

/** Also the Suspense fallback (pathname ""), so the rail never jumps while the URL streams in. */
export function ConsoleNavList({ allowed, pathname }: { allowed: Permission[]; pathname: string }) {
  return (
    <nav aria-label="Console" className="space-y-4">
      {SECTIONS.map((section) => {
        const items = section.items.filter((i) => allowed.includes(i.perm));
        if (items.length === 0) return null;
        return (
          <div key={section.title}>
            <p className="flex items-center gap-2 px-3 font-mono text-[10px] tracking-widest text-white/60 uppercase">
              <span aria-hidden="true" className={cn("size-1.5 rounded-full", items[0].dot)} />
              {section.title}
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "console-link group relative flex min-h-9 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                        active ? cn(ACTIVE[item.dot] ?? "bg-white", "text-ink shadow-[3px_3px_0_rgb(255_255_255/0.18)]") : "text-white/75 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <span className={cn("absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full transition-opacity", item.dot, active ? "opacity-100" : "opacity-0 group-hover:opacity-60")} aria-hidden="true" />
                      <CIcon name={item.icon} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
