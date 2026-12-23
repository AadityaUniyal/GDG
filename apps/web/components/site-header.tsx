import Link from "next/link";
import { BrandBar } from "@gdg/ui/brand/brand-bar";
import { BrandLockup } from "@gdg/ui/brand/brand-lockup";
import { mainNav } from "./nav";
import { AppLink } from "@gdg/ui/ui/button";
import { PhoneMenu } from "./phone-menu";

/**
 * One row at every width. From md up the links sit inline; below md they move into a menu, and below sm the
 * Dashboard button joins them (the header used to wrap to three rows, 162px, on phones).
 */
export function SiteHeader() {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="sticky top-0 z-40 border-b-2 border-ink bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80"
    >
      <BrandBar tone="pastel" className="h-1" />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-4">
        <BrandLockup className="h-7 sm:h-10" />
        <nav aria-label="Main" className="flex items-center gap-1">
          <ul className="hidden items-center gap-1 md:flex">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-full px-4 py-2 font-medium hover:bg-off-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Opens GDG Pass (a separate app): this button morphs into the app's frame. On phones it's in the menu. */}
          <AppLink href="/dashboard" variant="primary" className="max-sm:hidden md:ml-2" style={{ viewTransitionName: "app-frame" }}>
            Dashboard
          </AppLink>
          <PhoneMenu items={mainNav} />
        </nav>
      </div>
    </header>
  );
}
