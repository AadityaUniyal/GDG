import Link from "next/link";
import type { ReactNode } from "react";
import type { EventColour, PixelMood } from "@gdg/core/db/schema";
import type { HubDay } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HUB_COLOUR } from "@/lib/hub";
import { HubIcon } from "./icons";
import { JourneyTrack } from "./journey-track";
import { Forky } from "./forky";

/** Forky's tips on the day banner (board 12: a short list, no AI). General open-source habits, true for any repo. */
const FORKY_TIPS = [
  "git status tells you where you are.",
  "Read the repo's CONTRIBUTING file before your first change.",
  "Small pull requests get reviewed faster than big ones.",
  "Make a new branch for every change, never work on main.",
  "Stuck for 20 minutes? Ask a mentor. Asking early is a skill.",
  "Write the commit message for the person reading it next year.",
];

/**
 * Today's banner (board sections 05 and 08): a folder-tab card named after the day and its stage, the organiser's
 * headline and message, an optional pop button and the journey track of every event day. The open-source look adds
 * Forky in the day's mood.
 *
 * The button goes to a web page (new tab), one of the event's tasks, or a session (through the stable join link,
 * which opens the call when it's time and the sessions page otherwise).
 */
export function DayBanner({
  banner,
  day,
  git,
  forky,
  fallback,
  slug,
  journey,
  extra,
}: {
  slug: string;
  banner: HubDay | null;
  day: { day: number; of: number } | null;
  git: boolean;
  /** Forky's mood from the participant's state (see forkyMood); without it, the day's mood. */
  forky?: { mood: PixelMood; momentKey?: string; why: string };
  fallback: { title: string; colour: EventColour };
  /** The event's days for the journey track under the headline. */
  journey?: { dates: string[]; today: string; sessionDays: Set<string> };
  /** More buttons next to the banner's own (the lobby's "Get your seat"). */
  extra?: ReactNode;
}) {
  const colour = (banner?.colour ?? fallback.colour) as EventColour;
  const mood = forky?.mood ?? ((banner?.mood ?? "happy") as PixelMood);
  const c = HUB_COLOUR[colour];
  const target = banner?.ctaTarget ?? "";
  const cta = !banner?.ctaLabel
    ? null
    : target.startsWith("https://")
      ? { href: target, kind: "web" as const }
      : target.startsWith("task:")
        ? { href: `/e/${slug}/tasks/${target.slice(5)}`, kind: "task" as const }
        : target.startsWith("session:")
          ? { href: `/e/${slug}/join?s=${target.slice(8)}`, kind: "session" as const }
          : null;
  // The board's "pop" button: yellow, presses into its ink shadow.
  const ctaClass =
    "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-yellow px-5 font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none";
  const tab = [day ? `Day ${day.day}` : banner?.slot === "before" ? "Before" : banner?.slot === "after" ? "Wrapped" : null, banner?.stage].filter(Boolean).join(" · ") || "Today";
  return (
    <section aria-label="Today" className="relative pt-8 rise-in">
      <span className={cn("absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase", c.pastel)}>{tab}</span>
      <div className="relative overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-white shadow-hard">
        <div className="relative grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <h2 className="text-3xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl">{banner?.headline ?? `Welcome to ${fallback.title}`}</h2>
            {banner?.bodyMd ? (
              <p className="mt-3 max-w-2xl leading-relaxed whitespace-pre-line">{banner.bodyMd}</p>
            ) : !banner ? (
              <p className="mt-3 max-w-2xl leading-relaxed text-ink-muted">Sessions, tasks and updates for this event all live here.</p>
            ) : null}
            {((cta && banner?.ctaLabel) || extra) && (
              <div className="mt-5 flex flex-wrap gap-3">
                {!cta || !banner?.ctaLabel ? null : cta.kind === "web" ? (
                  <a href={cta.href} target="_blank" rel="noreferrer" className={ctaClass}>
                    {banner.ctaLabel} <HubIcon name="external" size={16} />
                  </a>
                ) : cta.kind === "session" ? (
                  // A route handler that redirects to the call: a plain link, not client navigation.
                  <a href={cta.href} className={ctaClass}>
                    {banner.ctaLabel} <HubIcon name="arrow" size={16} />
                  </a>
                ) : (
                  <Link href={cta.href} className={ctaClass}>
                    {banner.ctaLabel} <HubIcon name="arrow" size={16} />
                  </Link>
                )}
                {extra}
              </div>
            )}
          </div>
          {git && (
            <div className="mx-auto md:mx-0">
              <Forky
                mood={mood}
                size={150}
                loop
                tips={FORKY_TIPS}
                momentKey={forky?.momentKey ?? "day-banner"}
                title={forky ? `Forky (${forky.why})` : `Forky (today: ${mood.replace("-", " ")})`}
              />
            </div>
          )}
        </div>
        {journey && journey.dates.length > 1 && (
          <div className="border-t-2 border-dashed border-ink/15 px-6 pt-5 pb-6 sm:px-8">
            <JourneyTrack dates={journey.dates} today={journey.today} sessionDays={journey.sessionDays} />
          </div>
        )}
      </div>
    </section>
  );
}
