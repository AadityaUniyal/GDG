import type { EventColour, PixelMood } from "@gdg/core/db/schema";
import type { HubDay } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HUB_COLOUR } from "@/lib/hub";
import { Pixel } from "./pixel";

/**
 * Today's banner: stage, headline and the organiser's message, with an optional button. The open-source look adds
 * Pixel in the day's mood and a branch line; the standard look keeps to the brand's notched card.
 */
export function DayBanner({
  banner,
  day,
  git,
  fallback,
}: {
  banner: HubDay | null;
  day: { day: number; of: number } | null;
  git: boolean;
  fallback: { title: string; colour: EventColour };
}) {
  const colour = (banner?.colour ?? fallback.colour) as EventColour;
  const c = HUB_COLOUR[colour];
  const href = banner?.ctaTarget?.startsWith("https://") ? banner.ctaTarget : null;
  return (
    <section aria-label="Today" className={cn("relative overflow-hidden rounded-[var(--radius-card)] border-2 border-ink shadow-hard rise-in", c.pastel)}>
      {git && (
        // Branch lines: decoration only.
        <svg aria-hidden className="pointer-events-none absolute inset-y-0 right-0 h-full w-1/2 opacity-30" viewBox="0 0 300 200" preserveAspectRatio="none">
          <path d="M0 150 H120 C160 150 170 60 210 60 H300" fill="none" stroke="var(--color-ink)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
          <path d="M0 150 H300" fill="none" stroke="var(--color-ink)" strokeWidth="3" />
          <circle cx="120" cy="150" r="7" fill="white" stroke="var(--color-ink)" strokeWidth="3" />
          <circle cx="210" cy="60" r="7" fill="white" stroke="var(--color-ink)" strokeWidth="3" />
        </svg>
      )}
      <div className="relative grid items-center gap-4 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {day && <span className={cn("rounded-full border-2 border-ink px-3 py-0.5 font-mono text-xs font-bold uppercase", c.fill, colour === "yellow" ? "text-ink" : "text-white")}>Day {day.day} of {day.of}</span>}
            {banner && <span className="rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-xs uppercase">{banner.stage}</span>}
          </div>
          <h2 className="mt-3 text-3xl leading-tight font-medium text-balance sm:text-4xl">{banner?.headline ?? `Welcome to ${fallback.title}`}</h2>
          {banner?.bodyMd ? (
            <p className="mt-3 max-w-2xl leading-relaxed whitespace-pre-line">{banner.bodyMd}</p>
          ) : !banner ? (
            <p className="mt-3 max-w-2xl leading-relaxed text-ink-muted">Sessions, tasks and updates for this event all live here.</p>
          ) : null}
          {banner?.ctaLabel && href && (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              {banner.ctaLabel} <span aria-hidden>↗</span>
            </a>
          )}
        </div>
        {git && (
          <div className="mx-auto md:mx-0">
            <Pixel mood={(banner?.mood ?? "happy") as PixelMood} size={150} title={`Pixel, feeling ${(banner?.mood ?? "happy").replace("-", " ")}`} />
          </div>
        )}
      </div>
    </section>
  );
}
