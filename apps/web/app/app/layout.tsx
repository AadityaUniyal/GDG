import type { Metadata } from "next";
import { Suspense } from "react";
import { GdgLogo } from "@gdg/ui/brand/brand-lockup";
import { BuddyChat } from "@gdg/ui/buddy/buddy-chat";
import { LaunchScreen } from "@gdg/ui/motion/launch-screen";
import { Icon } from "@/components/icons";
import { RailNav, RailNavList, TabBar, TabBarList } from "@/components/shell/nav";
import { LevelRing } from "@/components/pass/level-ring";
import { SignOutButton } from "@/components/sign-out-button";
import { getMember, getProgress } from "@/lib/member";
// GDG Pass-only styles. Imported here (not in the root globals) so they load only on these pages, as before the merge.
import "./pass.css";

export const metadata: Metadata = {
  title: { default: "GDG Pass", template: "%s · GDG Pass" },
  robots: { index: false, follow: false },
};

/**
 * The member app ("GDG Pass"). Its own shell, separate from the public site: a rail on desktop,
 * a tab bar on phones. `view-transition-name: app-frame` pairs with the site's Dashboard button,
 * so clicking it morphs the button into this frame (cross-document view transition).
 */
export default function MemberLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="pass-shell min-h-dvh bg-off-white bg-dots lg:flex">
      {/* Launchpad intro: once per session, skipped for reduced motion (see launch-screen.tsx). */}
      <LaunchScreen label="GDG Pass" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="app-rail hidden shrink-0 lg:block lg:w-72">
        <div className="sticky top-0 flex h-dvh flex-col p-4">
          {/* min-h-0 + overflow: on short laptop screens (e.g. 1366×768) the nav would push the user row and sign-out below the fold. */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[var(--radius-card)] border-2 border-ink bg-white p-4 shadow-hard">
            {/* Plain <a>: the site is another app, so this is a full navigation (and a view transition). */}
            {/* The logo lockup already names the university, so the app name sits under it on its own. */}
            <a href="/" className="block rounded-xl p-1" aria-label="Back to the GDG GEU site">
              <GdgLogo className="h-9 w-auto max-w-full" />
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-0.5 font-mono text-xs tracking-wide text-white uppercase">GDG Pass</span>
            </a>
            {/* usePathname needs a Suspense boundary on dynamic routes; the fallback is the same nav without a highlight. */}
            <Suspense fallback={<RailNavList pathname="" />}>
              <RailNav />
            </Suspense>
            <div className="mt-auto">
              <Suspense fallback={<div className="h-16 skeleton rounded-2xl" />}>
                <RailUser />
              </Suspense>
            </div>
          </div>
        </div>
      </aside>

      <div className="app-frame min-w-0 flex-1" style={{ viewTransitionName: "app-frame" }}>
        <header className="flex items-center justify-between gap-3 px-4 pt-4 lg:hidden">
          <a href="/" className="flex items-center gap-2" aria-label="Back to the GDG GEU site">
            <GdgLogo className="h-6 w-auto" />
            <span className="text-lg font-medium">GDG Pass</span>
          </a>
          <Suspense fallback={null}>
            <MobileUser />
          </Suspense>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-28">
          {children}
        </main>
      </div>
      <Suspense fallback={<TabBarList pathname="" />}>
        <TabBar />
      </Suspense>
      {/* data-no-print: the print CSS hides .buddy-panel but the fixed launcher (and teaser) have no stable class of
          their own, so the whole chat is wrapped; `contents` keeps the wrapper out of the flex layout. */}
      <div data-no-print className="contents">
        <BuddyChat phoneTabBar />
      </div>
    </div>
  );
}

async function RailUser() {
  const { user, isStaff } = await getMember();
  const { level } = await getProgress(user.id);
  return (
    <div className="space-y-2">
      {isStaff && (
        <a href="/admin" style={{ viewTransitionName: "console-frame" }} className="flex min-h-11 items-center gap-2 rounded-2xl border-2 border-ink bg-ink px-3 font-medium text-white hover:bg-ink/90">
          <Icon name="shield" size={18} /> Open Console
        </a>
      )}
      <div className="flex items-center gap-3 rounded-2xl bg-off-white p-2">
        <LevelRing name={user.name} image={user.image} progress={level.progress} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{user.name}</p>
          <p className="font-mono text-[11px] text-ink-muted uppercase">
            Lv {level.level} · {level.name}
          </p>
        </div>
        <SignOutButton variant="compact" />
      </div>
    </div>
  );
}

async function MobileUser() {
  const { user } = await getMember();
  const { level } = await getProgress(user.id);
  return (
    <a href="/app/profile" aria-label={`Your profile, level ${level.level}`}>
      <LevelRing name={user.name} image={user.image} progress={level.progress} size={40} />
    </a>
  );
}
