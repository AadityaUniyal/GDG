import Link from "next/link";
import { communityLink, mainNav, footerNav, socialLinks } from "./nav";
import { BrandBar } from "@gdg/ui/brand/brand-bar";
import { GdgLogo } from "@gdg/ui/brand/brand-lockup";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t-2 border-ink bg-white">
      <BrandBar />
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-8 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <GdgLogo className="h-auto w-full max-w-[18rem]" />
            <p className="mt-4 max-w-xs text-sm text-ink-muted">
              A student-run chapter of the Google Developer Groups program, Dehradun.
            </p>
          </div>
          <FooterList title="Explore" items={mainNav.map((i) => ({ ...i, external: false }))} />
          <FooterList title="Community" items={[{ ...communityLink, external: true }, ...footerNav.map((i) => ({ ...i, external: false }))]} />
          <FooterList title="Follow" items={socialLinks.map((s) => ({ ...s, external: true }))} />
        </div>
        <Slogan />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink pt-6">
          <p className="font-mono text-sm text-ink-muted">#GDGOnCampus</p>
          <p className="font-mono text-sm text-ink-muted">
            {"<built by students, for students />"}
            <span className="ml-3 hidden text-ink-muted/70 lg:inline">psst… type g·d·g</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

const SLOGAN_COLORS = ["#4285f4", "#ea4335", "#f9ab00", "#34a853"];

/**
 * Giant outlined slogan. Each letter fills with a brand colour when the cursor passes and fades
 * back slowly, so sweeping across leaves a rainbow trail. CSS only (see .slogan-letter).
 * Decorative: the same words are the site's headline.
 */
function Slogan() {
  let n = 0;
  return (
    <p aria-hidden="true" className="mt-14 text-[clamp(2.75rem,11vw,8.5rem)] leading-[0.95] font-bold tracking-tight select-none">
      {["Build.", "Learn.", "Ship."].map((word) => (
        <span key={word} className="mr-[0.25em] inline-block whitespace-nowrap">
          {word.split("").map((ch, i) => (
            <span key={i} className="slogan-letter" style={{ "--c": SLOGAN_COLORS[n++ % 4] } as React.CSSProperties}>
              {ch}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}

function FooterList({ title, items }: { title: string; items: { href: string; label: string; external: boolean }[] }) {
  return (
    <nav aria-label={title}>
      <p className="font-mono text-sm tracking-wide text-ink-muted uppercase">{title}</p>
      {/* py-1.5 gives each link a tap target of at least 32px (WCAG 2.5.8 asks for 24px). */}
      <ul className="mt-2">
        {items.map((item) => (
          <li key={item.href}>
            {item.external ? (
              <a href={item.href} className="inline-block py-1.5 font-medium underline-offset-4 hover:underline" rel="noopener noreferrer" target="_blank">
                {item.label} <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <Link href={item.href} className="inline-block py-1.5 font-medium underline-offset-4 hover:underline">
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
