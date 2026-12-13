import Link from "next/link";
import { BrandBar } from "@gdg/ui/brand/brand-bar";
import { BrandLockup } from "@gdg/ui/brand/brand-lockup";
import { mainNav } from "./nav";
import { AppLink } from "@gdg/ui/ui/button";

export function SiteHeader() {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="relative z-40 border-b-2 border-ink bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:sticky md:top-0"
    >
      <BrandBar tone="pastel" className="h-1" />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 sm:py-4">
        <BrandLockup />
        <nav aria-label="Main" className="-ml-3 flex flex-wrap items-center gap-1 sm:ml-0">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-full px-3 py-2 font-medium hover:bg-off-white sm:px-4">
              {item.label}
            </Link>
          ))}
          {/* Opens GDG Pass (a separate app): this button morphs into the app's frame. */}
          <AppLink href="/app" variant="primary" className="ml-1 sm:ml-2" style={{ viewTransitionName: "app-frame" }}>
            Dashboard
          </AppLink>
        </nav>
      </div>
    </header>
  );
}
