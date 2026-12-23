import type { ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { ToneArt, toneIn } from "@gdg/ui/ui/tone-art";
import { Icon, type IconName } from "../icons";

/**
 * Page header: a pastel, dotted banner in the screen's colour (the same as its rail icon), with the icon tile,
 * a mono eyebrow, the title and small line-art. `data-tone` also colours the rest of the page: pass.css sets
 * --tone on the page from it, so cards and buttons below pick up the same colour. Neutral screens (Byte) get a
 * white banner with the four-colour strip.
 */
export function PageHeader({ icon, tone, eyebrow, title, children }: { icon: IconName; tone: string; eyebrow: string; title: ReactNode; children?: ReactNode }) {
  const name = toneIn(tone);
  return (
    <div
      data-tone={name ?? "none"}
      className={cn(
        "pass-hero rise-in relative overflow-hidden rounded-[var(--radius-card)] border-2 border-ink px-5 pt-9 pb-5 shadow-hard sm:px-6 sm:pb-6",
        name ? tone : "bg-white",
      )}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-80" />
      {name ? <ToneArt tone={name} className="absolute top-3 right-5 hidden sm:flex" /> : <span aria-hidden="true" className="pass-stripes" />}
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-white shadow-hard">
            <Icon name={icon} size={26} />
          </span>
          <div>
            <p className="font-mono text-xs text-ink uppercase">{eyebrow}</p>
            <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Panel({ className, children, tone = "bg-white" }: { className?: string; children: ReactNode; tone?: string }) {
  return <section className={cn("rounded-[var(--radius-card)] border-2 border-ink p-5 shadow-tone sm:p-6", tone, className)}>{children}</section>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton rounded-[var(--radius-card)] border-2 border-ink/10", className)} />;
}
