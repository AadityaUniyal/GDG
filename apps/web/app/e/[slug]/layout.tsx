import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { eventDayNumber, featuredSession, listHubSessions, sessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubTabs, type HubTab } from "@/components/hub/hub-tabs";
import { Pixel } from "@/components/hub/pixel";
import { getHub, HUB_COLOUR, type Hub } from "@/lib/hub";

export async function generateMetadata({ params }: LayoutProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  return { title: event ? `${event.title} · hub` : "Event hub", robots: { index: false, follow: false } };
}

/** Event hub (/e/[slug]): one event's private space. Confirmed participants and the event's team only. */
export default function HubLayout({ children, params }: LayoutProps<"/e/[slug]">) {
  return (
    <div className="min-h-dvh bg-off-white">
      <Suspense fallback={<HubSkeleton />}>
        <HubFrame params={params}>{children}</HubFrame>
      </Suspense>
    </div>
  );
}

const STAFF_LABEL = { organiser: "Organiser", mentor: "Mentor", lead: "Lead" } as const;

function tabsFor(hub: Hub, base: string): HubTab[] {
  const f = hub.features;
  const tabs: HubTab[] = [{ key: "home", label: "Home", href: base }];
  if (f.agenda) tabs.push({ key: "sessions", label: hub.theme.skin === "git" ? "Journey" : "Sessions", href: `${base}/sessions` });
  if (f.projects) tabs.push({ key: "projects", label: "Projects", href: `${base}/projects` });
  if (f.challenges) tabs.push({ key: "tasks", label: "Tasks", href: `${base}/tasks` });
  if (f.leaderboard && (f.leaderboardVisibility !== "hidden" || hub.isStaff)) tabs.push({ key: "leaderboard", label: "Leaderboard", href: `${base}/leaderboard` });
  if (hub.isStaff) tabs.push({ key: "organise", label: "Organise", href: `${base}/organise` });
  return tabs;
}

async function HubFrame({ params, children }: { params: LayoutProps<"/e/[slug]">["params"]; children: ReactNode }) {
  const { slug } = await params;
  const hub = await getHub(slug);
  const { event, theme, access } = hub;
  const base = `/e/${slug}`;
  const now = new Date();
  const day = eventDayNumber(event, now);
  const git = theme.skin === "git";
  const c = HUB_COLOUR[theme.colour];
  const next = hub.inside && hub.features.agenda ? featuredSession(await listHubSessions(db, event.id), now) : null;
  const nextState = next ? sessionState(next, now) : null;
  const opensMeet = nextState === "live" || nextState === "joinable";

  return (
    <>
      <header className={cn("relative overflow-hidden border-b-2 border-ink", c.pastel)}>
        {git && <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-40" />}
        <div className="relative mx-auto max-w-6xl px-4 pt-4 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Plain link: GDG Pass is another app on the same domain (full page load). */}
            <a href="/app/events" className="rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-medium hover:bg-off-white">
              <span aria-hidden>←</span> GDG Pass
            </a>
            {access.kind === "staff" && (
              <span className="rounded-full border-2 border-ink bg-g-yellow px-3 py-1 font-mono text-xs font-bold uppercase">{STAFF_LABEL[access.role]}</span>
            )}
            {next && nextState !== "ended" && (
              <a
                href={opensMeet && next.joinUrl ? `${base}/join?s=${next.id}` : `${base}/sessions`}
                target={opensMeet && next.joinUrl ? "_blank" : undefined}
                rel={opensMeet && next.joinUrl ? "noreferrer" : undefined}
                className={cn(
                  "ml-auto inline-flex max-w-full items-center gap-2 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium",
                  nextState === "live" ? "bg-g-red text-white" : "bg-white hover:bg-off-white",
                )}
              >
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", nextState === "live" ? "bg-white motion-safe:animate-blink" : "bg-g-green")} />
                <span className="truncate">
                  {nextState === "live" ? "Live: " : nextState === "joinable" ? "Join now: " : "Next: "}
                  {next.title}
                </span>
              </a>
            )}
          </div>
          <div className="mt-4 flex items-center gap-3">
            {git && <Pixel pose="head" size={52} />}
            <div className="min-w-0">
              <h1 className="text-3xl leading-tight font-medium break-words sm:text-4xl">
                {event.title}
                {theme.emoji ? <span className="ml-2">{theme.emoji}</span> : null}
              </h1>
              <p className="font-mono text-xs text-ink-muted uppercase">
                Event hub{day ? ` · day ${day.day} of ${day.of}` : now < event.startsAt ? " · starts soon" : now > event.endsAt ? " · wrapped up" : ""}
              </p>
            </div>
          </div>
          {hub.inside && (
            <div className="mt-4">
              <HubTabs tabs={tabsFor(hub, base)} />
            </div>
          )}
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {access.kind === "none" ? <NoAccess slug={slug} reason={access.reason} title={event.title} git={git} /> : children}
      </main>
    </>
  );
}

const NO_ACCESS = {
  not_registered: "This hub is for people registered for the event. Register on the event page, then come back here.",
  waitlisted: "You're on the waitlist. The hub opens for you as soon as your seat is confirmed.",
  cancelled: "Your registration was cancelled, so the hub is closed for you. You can register again on the event page if seats are open.",
} as const;

function NoAccess({ slug, reason, title, git }: { slug: string; reason: keyof typeof NO_ACCESS; title: string; git: boolean }) {
  return (
    <div className="mx-auto max-w-xl rounded-[var(--radius-card)] border-2 border-ink bg-white p-8 text-center shadow-hard rise-in">
      {git ? (
        <div className="flex justify-center">
          <Pixel mood="sleepy" pose="head" size={110} />
        </div>
      ) : null}
      <h2 className="mt-4 text-2xl font-medium">The {title} hub is for participants</h2>
      <p className="mt-2 text-ink-muted">{NO_ACCESS[reason]}</p>
      <a href={`/events/${slug}`} className="mt-6 inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-ink px-5 font-medium text-white hover:bg-black">
        Go to the event page
      </a>
    </div>
  );
}

function HubSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the hub" className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="skeleton h-28 rounded-[var(--radius-tile)]" />
      <div className="skeleton h-56 rounded-[var(--radius-card)]" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="skeleton h-40 rounded-[var(--radius-tile)]" />
        <div className="skeleton h-40 rounded-[var(--radius-tile)]" />
        <div className="skeleton h-40 rounded-[var(--radius-tile)]" />
      </div>
    </div>
  );
}
