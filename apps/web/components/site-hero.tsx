import type { ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { ToneArt, type ToneName } from "@gdg/ui/ui/tone-art";

const FILL: Record<ToneName, string> = {
  blue: "bg-g-blue-pastel tone-blue",
  red: "bg-g-red-pastel tone-red",
  yellow: "bg-g-yellow-pastel tone-yellow",
  green: "bg-g-green-pastel tone-green",
};

/**
 * The pastel, dotted top band the site's main pages use (Events, Showcase, Team, About), for the smaller pages
 * (Verify, Privacy, Code of Conduct) so none of them opens on plain white. It also sets --tone for the page body.
 */
export function SiteHero({ tone, eyebrow, title, children, narrow = false }: { tone: ToneName; eyebrow: string; title: ReactNode; children?: ReactNode; narrow?: boolean }) {
  return (
    <section className={cn("relative overflow-hidden border-b-2 border-ink", FILL[tone])}>
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className={cn("relative mx-auto px-4 py-14 sm:px-6", narrow ? "max-w-3xl" : "max-w-6xl")}>
        <ToneArt tone={tone} className="absolute top-6 right-6 hidden sm:flex" />
        <MonoLabel className="rise-in">{`// ${eyebrow}`}</MonoLabel>
        <h1 className="rise-in mt-3 text-4xl font-medium tracking-tight text-balance sm:text-5xl" style={{ "--d": "120ms" } as React.CSSProperties}>
          {title}
        </h1>
        {children && (
          <div className="rise-in mt-4 max-w-xl text-lg" style={{ "--d": "240ms" } as React.CSSProperties}>
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
