import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { eventDayNumber, featuredSession, listHubSessions, listTasksForParticipant, sessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubBottomBar, HubTabs, type HubTab } from "@/components/hub/hub-tabs";
import { HubLobby } from "@/components/hub/lobby";
import { setHubPreviewAction } from "./preview-actions";
import { CommitDrift, HubWordmark } from "@/components/hub/world";
import { Pixel } from "@/components/hub/pixel";
import { getHub, HUB_COLOUR, type Hub } from "@/lib/hub";

export async function generateMetadata({ params }: LayoutProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  return { title: event ? `${event.title} · hub` : "Event hub", robots: { index: false, follow: false } };
}

/**
 * Event hub (/e/[slug]): one event's own space. Inside: confirmed participants and the event's team. Everyone else
 * (signed out, not registered, waitlisted) gets the lobby, which shows the event in its own look and takes registrations.
 */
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

function tabsFor(hub: Hub, base: string, openTasks: number): HubTab[] {
  const f = hub.features;
  const tabs: HubTab[] = [{ key: "home", label: "Home", icon: "home", href: base }];
  if (f.agenda) {
    tabs.push(
      hub.theme.skin === "git"
        ? { key: "sessions", label: "Journey", icon: "branch", href: `${base}/sessions` }
        : { key: "sessions", label: "Sessions", icon: "video", href: `${base}/sessions` },
    );
  }
  if (f.challenges) tabs.push({ key: "tasks", label: "Tasks", icon: "check-square", href: `${base}/tasks`, count: openTasks });
  if (f.leaderboard && (f.leaderboardVisibility !== "hidden" || hub.isStaff)) tabs.push({ key: "leaderboard", label: "Leaderboard", short: "Board", icon: "chart", href: `${base}/leaderboard` });
  if (f.projects) tabs.push({ key: "projects", label: "Projects", icon: "folder", href: `${base}/projects` });
  if (hub.isStaff) tabs.push({ key: "organise", label: "Organise", icon: "settings", href: `${base}/organise` });
  return tabs;
}

/** Tasks that are open and still need something from this participant (nothing sent yet, or changes asked). */
async function countOpenTasks(hub: Hub, now: Date) {
  if (!hub.features.challenges || !hub.user || hub.access.kind === "none" || !hub.access.registrationId) return 0;
  const tasks = await listTasksForParticipant(db, hub.event.id, hub.user.id, now);
  return tasks.filter((t) => (!t.dueAt || t.dueAt > now) && (!t.submission || t.submission.status === "changes_requested")).length;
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
  const [sessions, openTasks] = await Promise.all([
    hub.inside && hub.features.agenda ? listHubSessions(db, event.id) : Promise.resolve([]),
    hub.inside ? countOpenTasks(hub, now) : Promise.resolve(0),
  ]);
  const next = featuredSession(sessions, now);
  const nextState = next ? sessionState(next, now) : null;
  const opensCall = nextState === "live" || nextState === "joinable";
  const tabs = hub.inside ? tabsFor(hub, base, openTasks) : [];
  const status = day ? `Day ${day.day} of ${day.of}` : now < event.startsAt ? "Starts soon" : now > event.endsAt ? "Wrapped up" : null;
  const minsTo = next ? Math.round((next.startsAt.getTime() - now.getTime()) / 60_000) : 0;

  const real = hub.realAccess;
  return (
    <>
      {hub.preview && (
        // The team's "view as" preview: always visible, always one click from the team view.
        <div role="status" className="border-b-2 border-ink bg-g-yellow px-4 py-2">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-mono text-xs font-bold uppercase">Preview</span>
            <span className="min-w-0 flex-1">
              {hub.preview === "participant"
                ? "You're seeing the hub as a participant, through your own registration. What you do here is real: attendance, tasks and points count."
                : "You're seeing what a visitor who hasn't registered sees. The register box shows your own registration."}
            </span>
            <form action={setHubPreviewAction.bind(null, slug, null)}>
              <button type="submit" className="inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-ink px-4 font-medium text-white hover:bg-black">
                Back to team view
              </button>
            </form>
          </div>
        </div>
      )}
      <header className={cn("relative overflow-x-clip border-b-2 border-ink", c.pastel)}>
        {git ? <CommitDrift /> : <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-40" />}
        <div className="relative mx-auto max-w-6xl px-4 pt-5 pb-3 md:pb-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            {git && <Pixel pose="head" size={48} className="rise-in" />}
            <h1 className="min-w-0">
              <HubWordmark title={event.title} git={git} />
              {theme.emoji ? <span className="ml-2 text-3xl">{theme.emoji}</span> : null}
            </h1>
            {status && <span className="rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-xs font-bold">{status}</span>}
            <div className="ml-auto flex items-center gap-2">
              {access.kind === "staff" && (
                <span className="rounded-full border-2 border-ink bg-g-yellow px-3 py-1 font-mono text-xs font-bold uppercase">{STAFF_LABEL[access.role]}</span>
              )}
              {real.kind === "staff" && !hub.preview && (
                // "View as": check what participants and visitors see without a second account.
                <details className="group relative">
                  <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium hover:bg-off-white [&::-webkit-details-marker]:hidden">
                    View as <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
                  </summary>
                  <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border-2 border-ink bg-white p-2 shadow-hard">
                    <form action={setHubPreviewAction.bind(null, slug, "participant")}>
                      <button
                        type="submit"
                        disabled={!real.registrationId}
                        className="w-full rounded-lg px-3 py-2 text-left hover:bg-off-white disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                      >
                        <span className="block font-medium">A participant</span>
                        <span className="block text-xs text-ink-muted">
                          {real.registrationId ? "The hub through your own registration." : "Register for the event first: the preview uses your own registration."}
                        </span>
                      </button>
                    </form>
                    <form action={setHubPreviewAction.bind(null, slug, "visitor")}>
                      <button type="submit" className="w-full rounded-lg px-3 py-2 text-left hover:bg-off-white">
                        <span className="block font-medium">A visitor</span>
                        <span className="block text-xs text-ink-muted">The lobby people see before they register.</span>
                      </button>
                    </form>
                  </div>
                </details>
              )}
              {/* Plain link: GDG Pass is another app on the same domain (full page load). */}
              <a href="/app/events" className="inline-flex min-h-9 items-center gap-1 rounded-full border-2 border-transparent px-3 text-sm font-medium hover:border-ink hover:bg-white">
                GDG Pass
              </a>
            </div>
          </div>
          {hub.inside && (
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <HubTabs tabs={tabs} />
              {next && nextState !== "ended" && (
                <a
                  href={opensCall && next.joinUrl ? `${base}/join?s=${next.id}` : `${base}/sessions`}
                  target={opensCall && next.joinUrl ? "_blank" : undefined}
                  rel={opensCall && next.joinUrl ? "noreferrer" : undefined}
                  className={cn(
                    "mb-5 inline-flex max-w-full items-center gap-2 rounded-full border-2 border-ink py-1 pr-1 pl-3 text-sm font-medium md:ml-auto",
                    nextState === "live" ? "bg-ink text-white" : "bg-white hover:bg-off-white",
                  )}
                >
                  <span aria-hidden className="relative flex size-2.5 shrink-0">
                    {nextState === "live" && <span className="hub-ring absolute inset-0 rounded-full bg-g-red" />}
                    <span className={cn("relative size-2.5 rounded-full", nextState === "live" ? "bg-g-red" : nextState === "joinable" ? "bg-g-green" : "bg-g-blue")} />
                  </span>
                  <span className="truncate">
                    {nextState === "live" ? "Live now · " : nextState === "joinable" ? `Starts in ${Math.max(1, minsTo)} min · ` : "Next · "}
                    {next.title}
                  </span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", opensCall && next.joinUrl ? "bg-g-blue text-white" : "bg-off-white text-ink")}>
                    {opensCall && next.joinUrl ? "Join" : "Details"}
                  </span>
                </a>
              )}
            </div>
          )}
        </div>
      </header>
      <main id="main" className={cn("mx-auto max-w-6xl px-4 py-6 sm:py-8", hub.inside && "pb-28 md:pb-10")}>
        {access.kind === "none" ? <HubLobby hub={hub} reason={access.reason} /> : children}
      </main>
      {hub.inside && <HubBottomBar tabs={tabs} />}
    </>
  );
}

/** Loading = commit pulse (board 16 · 13): skeletons the size of the real cards, with a mint dot on the rail. */
function HubSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the hub" className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="relative h-3 max-w-md">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink/20" />
        <span className="hub-commit-dot absolute top-0 size-3 rounded-full border-2 border-ink bg-g-green" />
      </div>
      <div className="skeleton h-64 rounded-[var(--radius-tile)]" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="skeleton h-48 rounded-[var(--radius-tile)]" />
        <div className="skeleton h-48 rounded-[var(--radius-tile)]" />
        <div className="skeleton h-48 rounded-[var(--radius-tile)]" />
      </div>
    </div>
  );
}
