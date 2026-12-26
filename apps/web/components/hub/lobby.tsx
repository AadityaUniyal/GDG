import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { istDate, listEventDays, listHubSessions, listTasksForStaff, pickBanner } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { SeatPanel } from "@/app/(site)/events/[slug]/seat-panel";
import { HUB_COLOUR, type Hub, type HubVisitorAccess } from "@/lib/hub";
import { dayLabel, eventDates } from "@/lib/hub-format";
import { DayBanner } from "./day-banner";
import { FlapCountdown } from "./flap-countdown";
import { HubIcon } from "./icons";
import { Forky } from "./forky";

const WHY = {
  signed_out: "Sign in with Google and register to get your GDG Pass. Then open the event portal from Events in your dashboard: sessions, tasks, points and the leaderboard.",
  not_registered: "Register to get your GDG Pass. Then open the event portal from Events in your dashboard: sessions, tasks, points and the leaderboard.",
  waitlisted: "You're on the waitlist. The hub opens for you as soon as your seat is confirmed.",
  cancelled: "Your registration was cancelled, so the hub is closed for you. You can register again here if seats are open.",
} as const satisfies Record<Extract<HubVisitorAccess, { kind: "none" }>["reason"], string>;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The hub's lobby (board sections 05 and 08, seen from outside): what visitors who can't be inside yet see at
 * /e/slug. It wears the event's look (today's banner, Forky, the journey) and takes registrations right here, so the
 * event's card opens straight into its own world. Only the overview and the schedule: no seat counter, tasks,
 * resources or meeting links. Registering leads to the person's GDG Pass, and the dashboard leads on to the portal.
 */
export async function HubLobby({ hub, reason }: { hub: Hub; reason: keyof typeof WHY }) {
  const { event, theme, features } = hub;
  const now = new Date();
  const git = theme.skin === "git";
  const c = HUB_COLOUR[theme.colour];
  const [sessions, days, tasks] = await Promise.all([
    features.agenda ? listHubSessions(db, event.id) : Promise.resolve([]),
    listEventDays(db, event.id),
    features.challenges ? listTasksForStaff(db, event.id) : Promise.resolve([]),
  ]);
  const banner = pickBanner(days, event, now);
  const dates = eventDates(event.startsAt, event.endsAt);
  const sessionDays = new Set(sessions.map((s) => istDate(s.startsAt)));
  // Tasks the team has scheduled or opened (drafts stay a secret), by kind, for the "6 sessions · 2 assignments" line.
  const scheduled = tasks.filter((t) => t.opensAt);
  const assignments = scheduled.filter((t) => t.kind === "report" || t.kind === "contribution").length;
  const showcases = scheduled.filter((t) => t.kind === "showcase").length;
  const started = now >= event.startsAt;
  const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: event.timezone });
  // "Every session starts at 8 PM" only when that's true of all of them.
  const startTimes = new Set(sessions.map((s) => time.format(s.startsAt)));
  const sameTime = startTimes.size === 1 ? [...startTimes][0] : null;
  const facts = [
    sessions.length ? plural(sessions.length, "live session") : null,
    assignments ? plural(assignments, "assignment") : null,
    showcases ? plural(showcases, "showcase") : null,
    event.isOnline ? "Online" : event.venue,
    event.level ? `${event.level[0]!.toUpperCase()}${event.level.slice(1)} friendly` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-10">
      <DayBanner
        // Outside the hub the banner's own button (a call, a task) isn't theirs yet: the lobby's is "Register".
        banner={banner ? { ...banner, ctaLabel: null, ctaTarget: null } : null}
        day={null}
        git={git}
        slug={event.slug}
        fallback={{ title: event.title, colour: theme.colour }}
        journey={{ dates, today: istDate(now), sessionDays }}
        extra={
          <a href="#join" className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-yellow px-5 font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none">
            {reason === "waitlisted" ? "See your place" : "Register"} <HubIcon name="arrow" size={16} />
          </a>
        }
      />

      {facts.length > 0 && (
        <ul aria-label="At a glance" className="stagger -mt-4 flex flex-wrap gap-2">
          {facts.map((f) => (
            <li key={f} className="rounded-full border-2 border-ink bg-white px-3.5 py-1 font-mono text-xs font-bold tracking-wide uppercase">
              {f}
            </li>
          ))}
          {event.topics.map((t) => (
            <li key={t} className={cn("rounded-full border-2 border-ink px-3.5 py-1 text-sm font-medium", c.pastel)}>
              {t}
            </li>
          ))}
        </ul>
      )}

      <div className="grid items-start gap-x-6 gap-y-10 lg:grid-cols-[1fr_minmax(0,24rem)]">
        <div className="space-y-10">
          {sessions.length > 0 && (
            <section aria-labelledby="lobby-journey" className="relative pt-8">
              <span className="absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink bg-white px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase">
                {git ? "git log --journey" : "The plan"}
              </span>
              <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
                <h2 id="lobby-journey" className="text-2xl font-bold tracking-tight">
                  The journey
                </h2>
                <p className="mt-1 text-ink-muted">
                  {sameTime ? `Every session starts at ${sameTime} IST. ` : "Times are in IST. "}Registered people join from the event portal after verifying their GDG Pass.
                </p>
                <ol className="relative mt-6 space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:border-l-[3px] before:border-dotted before:border-ink/50">
                  {sessions.map((s, i) => {
                    const done = s.endsAt < now;
                    return (
                      <li key={s.id} className="relative flex gap-4">
                        <span
                          aria-hidden
                          className={cn(
                            "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink font-mono text-sm font-bold",
                            done ? "bg-g-green" : i === 0 && !started ? "bg-g-yellow" : "bg-white",
                          )}
                        >
                          {done ? "✓" : i + 1}
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <p className="font-mono text-xs font-bold tracking-wide text-ink-muted uppercase">
                            {dayLabel(istDate(s.startsAt))} · {time.format(s.startsAt)}
                          </p>
                          <h3 className="text-lg font-bold">{s.title}</h3>
                          {s.description && <p className="mt-0.5 leading-relaxed text-ink-muted">{s.description}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          )}

          <section aria-labelledby="lobby-about" className="relative pt-8">
            <span className={cn("absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase", c.pastel)}>
              {git ? "README.md" : "About"}
            </span>
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
              <h2 id="lobby-about" className="text-2xl font-bold tracking-tight">
                About {event.title}
              </h2>
              <p className="mt-2 text-lg leading-relaxed">{event.summary}</p>
              {event.bodyMd && <div className="mt-4 leading-relaxed whitespace-pre-line text-ink-muted">{event.bodyMd}</div>}
              <a href={`/events/${event.slug}`} className="mt-6 inline-flex items-center gap-1 font-medium underline underline-offset-4">
                Event page: add to calendar, share <HubIcon name="arrow" size={16} />
              </a>
            </div>
          </section>
        </div>

        <aside id="join" aria-labelledby="lobby-join" className="relative scroll-mt-24 pt-8 lg:sticky lg:top-6">
          <span className="absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink bg-g-yellow px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase">
            {git ? "git clone" : "Join"}
          </span>
          <div className={cn("rounded-[var(--radius-tile)] border-2 border-ink p-5 shadow-hard", c.pastel)}>
            <div className="flex items-start gap-3">
              {git && <Forky mood={reason === "cancelled" ? "sleepy" : "happy"} pose="head" size={64} className="shrink-0" />}
              <div>
                <h2 id="lobby-join" className="text-xl font-bold">
                  {reason === "waitlisted" ? "You're on the list" : `Join ${event.title}`}
                </h2>
                <p className="mt-1 text-sm leading-relaxed">
                  {event.interestFormUrl && (reason === "signed_out" || reason === "not_registered")
                    ? "Two steps: fill the interest form (it adds you to the WhatsApp group), then register here to get your GDG Pass. The pass opens the event portal from Events in your dashboard."
                    : WHY[reason]}
                </p>
              </div>
            </div>
            {!started && (
              <div className="mt-5">
                <p className="font-mono text-xs font-bold tracking-wide uppercase">Starts in</p>
                <FlapCountdown to={event.startsAt.toISOString()} className="mt-2" />
              </div>
            )}
            <div className="mt-5">
              <Suspense fallback={<div className="skeleton h-40 rounded-[var(--radius-card)] border-2 border-ink" />}>
                <SeatPanel eventId={event.id} slug={event.slug} form={event.registrationForm} returnTo={`/e/${event.slug}`} />
              </Suspense>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
