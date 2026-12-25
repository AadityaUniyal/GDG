import type { Metadata } from "next";
import { Suspense } from "react";
import { permissionsFor } from "@gdg/core/lib/auth/permissions";
import { roleLabel } from "@gdg/core/lib/auth/role-info";
import { getViewer } from "@gdg/core/lib/auth/rbac";
import { LaunchScreen } from "@gdg/ui/motion/launch-screen";
import { cn } from "@gdg/ui/ui/cn";
import { CIcon } from "@/components/console/icons";
import { MobileMenu } from "@/components/console/mobile-menu";
import { ConsoleNav, ConsoleNavList } from "@/components/console/nav";
import { SignOutButton } from "@/components/sign-out-button";
// Console-only styles. Imported here (not in the root globals) so they load only on these pages, as before the merge.
import "./console.css";

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Console · GDG GEU" },
  robots: { index: false, follow: false },
};

/**
 * The organisers' app ("Console"). Deliberately unlike GDG Pass: a dark command rail and a light,
 * dense work surface. The surface carries `view-transition-name: console-frame`, which pairs with
 * GDG Pass's "Open Console" button for the launch animation.
 */
export default function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="console min-h-dvh bg-[#141414] text-ink lg:flex">
      <LaunchScreen label="Console" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <aside className="console-rail shrink-0 text-white lg:sticky lg:top-0 lg:h-dvh lg:w-64">
        <div className="flex h-full flex-col p-3">
          <div className="flex items-center justify-between gap-2 px-2 py-2">
            <a href="/" className="flex items-center gap-2.5" aria-label="Back to the GDG GEU site">
              {/* Compact mark: the four brand colours (the full lockup is too wide for the rail). */}
              <span className="grid size-9 grid-cols-2 gap-0.5 rounded-xl bg-white p-1.5" aria-hidden="true">
                <span className="rounded-[3px] bg-g-blue" />
                <span className="rounded-[3px] bg-g-red" />
                <span className="rounded-[3px] bg-g-green" />
                <span className="rounded-[3px] bg-g-yellow" />
              </span>
              <span className="leading-tight">
                <span className="block font-medium">Console</span>
                <span className="block font-mono text-[10px] tracking-widest text-white/50 uppercase">GDG on Campus GEU</span>
              </span>
            </a>
          </div>

          {/* Phones: the rail folds into a menu (closes itself on navigation), footer included so phones see it too. */}
          <MobileMenu>
            <div className="mt-3">
              <Suspense fallback={null}>
                <RailNav />
              </Suspense>
            </div>
            <RailFooter className="mt-4" />
          </MobileMenu>
          <div className="mt-3 hidden flex-1 overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.15)_transparent] lg:block">
            <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-white/5" />}>
              <RailNav />
            </Suspense>
          </div>

          <RailFooter className="mt-4 hidden lg:block" />
        </div>
      </aside>

      <div className="min-w-0 flex-1 p-2 lg:py-3 lg:pr-3 lg:pl-0">
        <main id="main" className="console-surface min-h-[calc(100dvh-1.5rem)] rounded-[1.5rem] bg-[#fafaf8] px-4 pt-6 pb-24 sm:px-8 sm:pt-8" style={{ viewTransitionName: "console-frame" }}>
          {children}
        </main>
      </div>
    </div>
  );
}

async function RailNav() {
  const viewer = await getViewer();
  const allowed = viewer ? permissionsFor(viewer.roles) : [];
  return (
    <Suspense fallback={<ConsoleNavList allowed={allowed} pathname="" />}>
      <ConsoleNav allowed={allowed} />
    </Suspense>
  );
}

/** Cross-app links stay plain <a>: GDG Pass and the site are other apps on this domain, so they need a full page load. */
function RailFooter({ className }: { className: string }) {
  return (
    <div className={cn("space-y-1 border-t border-white/10 pt-3", className)}>
      <a href="/app" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white">
        <CIcon name="pass" /> Open GDG Pass
      </a>
      <a href="/" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white">
        <CIcon name="globe" /> View site
      </a>
      <Suspense fallback={null}>
        <RailUser />
      </Suspense>
    </div>
  );
}

async function RailUser() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const staffRoles = viewer.roles.filter((r) => r !== "member");
  return (
    <div className="mt-2 rounded-xl bg-white/5 p-1.5">
      <div className="px-1.5 pt-1 pb-2">
        <p className="truncate text-sm font-medium">{viewer.user.name}</p>
        <p className="truncate text-xs text-white/55">{viewer.user.email}</p>
        <p className="mt-1 font-mono text-[10px] tracking-widest text-g-yellow-ht uppercase">{staffRoles.map(roleLabel).join(" · ") || "Member"}</p>
      </div>
      <SignOutButton variant="rail" />
    </div>
  );
}
