import type { Metadata } from "next";
import Link from "next/link";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { ButtonLink } from "@gdg/ui/ui/button";
import { LineIcon } from "@gdg/ui/ui/illustrations";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

// Where people usually meant to go.
const places = [
  { href: "/events", label: "Events", body: "What's coming up and what already happened.", bg: "bg-g-blue-pastel" },
  { href: "/start", label: "Where do I start?", body: "Three taps and Byte suggests a first step.", bg: "bg-g-green-pastel" },
  { href: "/showcase", label: "Showcase", body: "Projects built by members.", bg: "bg-g-yellow-pastel" },
] as const;

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative flex-1 overflow-hidden bg-g-red-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 md:grid-cols-[auto_1fr]">
          <div className="relative mx-auto">
            <span aria-hidden="true" className="absolute -top-2 -right-6 rounded-2xl rounded-bl-md border-2 border-ink bg-white px-3 py-1.5 font-mono text-sm shadow-hard">
              404?!
            </span>
            <BuddyAvatar mood="oops" size={180} className="size-32 sm:size-[180px]" />
          </div>
          <div>
            <p className="font-mono text-sm tracking-wide text-ink-muted uppercase">{"// error 404"}</p>
            <h1 className="mt-2 text-4xl font-medium tracking-tight text-balance sm:text-5xl">This page wandered off.</h1>
            <p className="mt-3 max-w-lg text-lg text-ink-muted">
              The link may be old, or the event may have moved. Byte checked everywhere. Try one of these instead:
            </p>
            <ButtonLink href="/" variant="pop" size="lg" className="group/cta mt-6">
              Back to home
              <LineIcon name="arrow" size={20} className="transition-transform group-hover/cta:translate-x-1" />
            </ButtonLink>
          </div>
        </div>
        <ul className="relative mx-auto grid max-w-5xl gap-4 px-4 pb-16 sm:grid-cols-3 sm:px-6">
          {places.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                className={`group flex h-full flex-col gap-1 rounded-[var(--radius-tile)] border-2 border-ink p-5 transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-hard ${p.bg}`}
              >
                <span className="flex items-center gap-2 text-lg font-medium">
                  {p.label}
                  <LineIcon name="arrow" size={18} className="transition-transform group-hover:translate-x-1" />
                </span>
                <span className="text-sm text-ink-muted">{p.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
