import type { Metadata } from "next";
import Link from "next/link";
import { Google_Sans_Flex } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { forkyAiEnabled } from "@gdg/core/modules/forky";
import { eventDayNumber, featuredSession, JOIN_EARLY_MS, listHubSessions, listTasksForParticipant, sessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubBottomBar, HubTabs, type HubTab } from "@/components/hub/hub-tabs";
import { HubLobby } from "@/components/hub/lobby";
import { setHubTeamViewAction } from "./view-actions";
import { CommitDrift, HubWordmark } from "@/components/hub/world";
import { Forky } from "@/components/hub/forky";
import { AskForkyPill, ForkyChat, ForkyLauncher } from "@/components/hub/forky-chat";
import { HubMotionGate } from "@/components/hub/motion-gate";
import { HubToaster } from "@/components/hub/toast";
import { HubStickyBar } from "@/components/hub/sticky-bar";
import { RefreshAt, RefreshEvery } from "@/components/hub/live";
import { getHub, HUB_COLOUR, type Hub } from "@/lib/hub";

// The git skin's display face (board 02 type): Google Sans Flex, so headings can go ExtraBold. Loaded by hub pages only.
const sansFlex = Google_Sans_Flex({
  variable: "--font-google-sans-flex",
  subsets: ["latin"],
  display: "swap",
  adjustFontFallback: false,
  fallback: ["system-ui", "Segoe UI", "Roboto", "sans-serif"],
});

export async function generateMetadata({ params }: LayoutProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  return { title: event ? `${event.title} · hub` : "Event hub", robots: { index: false, follow: false } };
}

/**
 * Event hub (/e/[slug]): one event's own space, always opened the way participants see it. Inside: confirmed
 * participants (the team too, through their own registration). Everyone else (signed out, not registered, waitlisted)
 * gets the lobby, which shows the event in its own look and takes registrations. The team's tools are behind the
 * opt-in team view.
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

/**
 * Tasks that are open and still need something from this participant (nothing sent yet, or changes asked), and the
 * soonest one due within a day with nothing sent (Forky peeks over the phone bar for it).
 */
async function openTaskInfo(hub: Hub, now: Date) {
  const none = { count: 0, dueSoon: null };
  if (!hub.features.challenges || !hub.user || hub.access.kind === "none" || !hub.access.registrationId) return none;
  const tasks = await listTasksForParticipant(db, hub.event.id, hub.user.id, now);
  const open = tasks.filter((t) => (!t.dueAt || t.dueAt > now) && (!t.submission || t.submission.status === "changes_requested"));
  const dueSoon =
    open
      .filter((t) => !t.submission && t.dueAt && t.dueAt.getTime() - now.getTime() < 86_400_000)
      .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())
      .map((t) => ({ id: t.id, title: t.title, dueAt: t.dueAt! }))[0] ?? null;
  return { count: open.length, dueSoon };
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
  const [sessions, taskInfo] = await Promise.all([
    hub.inside && hub.features.agenda ? listHubSessions(db, event.id) : Promise.resolve([]),
    hub.inside ? openTaskInfo(hub, now) : Promise.resolve({ count: 0, dueSoon: null }),
  ]);
  const openTasks = taskInfo.count;
  const dueSoon = git ? taskInfo.dueSoon : null;
  const hoursLeft = dueSoon ? Math.max(1, Math.round((dueSoon.dueAt.getTime() - now.getTime()) / 3_600_000)) : 0;
  const next = featuredSession(sessions, now);
  const nextState = next ? sessionState(next, now) : null;
  const opensCall = nextState === "live" || nextState === "joinable";
  const tabs = hub.inside ? tabsFor(hub, base, openTasks) : [];
  const status = day ? `Day ${day.day} of ${day.of}` : now < event.startsAt ? "Starts soon" : now > event.endsAt ? "Wrapped up" : null;
  const minsTo = next ? Math.round((next.startsAt.getTime() - now.getTime()) / 60_000) : 0;
  // Sessions flip on time without a reload (board 05): re-render when the next ones open, go live and end in the next
  // day, and every minute while one is open (so a changed link or an organiser's "live now" shows up).
  const dayAhead = now.getTime() + 86_400_000;
  const flips = sessions
    .flatMap((s) => [s.startsAt.getTime() - JOIN_EARLY_MS, s.startsAt.getTime(), s.endsAt.getTime()])
    .filter((t) => t > now.getTime() && t < dayAhead)
    .map((t) => new Date(t).toISOString());

  const real = hub.realAccess;
  return (
    // The git skin is the green world (board 02): Ground, Paper cards and the brighter Celebrate yellow, hub-only.
    <div className={cn("hub-root min-h-dvh", git && cn("hub-git", sansFlex.variable))}>
      <HubMotionGate />
      {hub.teamView && (
        // The team view is opt-in and always one click from what participants see.
        <div role="status" className="border-b-2 border-ink bg-g-yellow px-4 py-2">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-mono text-xs font-bold uppercase">Team view</span>
            {hub.features.hub ? (
              <>
                <span className="min-w-0 flex-1">You&apos;re seeing the organiser tools. Participants never see this strip, the Organise tab or the review queues.</span>
                <form action={setHubTeamViewAction.bind(null, slug, false)}>
                  <button type="submit" className="inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-ink px-4 font-medium text-white hover:bg-black">
                    See it as participants do
                  </button>
                </form>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1">The hub is off, so only the team can open it. Participants go to the public event page.</span>
                <Link href={`${base}/organise?s=setup#hub-settings`} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-ink px-4 font-medium text-white hover:bg-black">
                  Turn it on in Organise
                </Link>
              </>
            )}
          </div>
        </div>
      )}
      <HubStickyBar watch="hub-header" className={c.pastel}>
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4">
          <span className="min-w-0 truncate font-bold tracking-tight">{event.title}</span>
          {status && <span className="hidden shrink-0 rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold sm:inline">{status}</span>}
          {next && nextState !== "ended" && (
            <a
              href={opensCall && next.joinUrl ? `${base}/join?s=${next.id}` : `${base}/sessions`}
              target={opensCall && next.joinUrl ? "_blank" : undefined}
              rel={opensCall && next.joinUrl ? "noreferrer" : undefined}
              className={cn(
                "ml-auto hidden shrink-0 items-center gap-2 rounded-full border-2 border-ink px-3 py-0.5 text-sm font-medium md:inline-flex",
                nextState === "live" ? "bg-ink text-white" : "bg-white hover:bg-off-white",
              )}
            >
              <span aria-hidden className={cn("size-2 rounded-full", nextState === "live" ? "bg-g-red" : nextState === "joinable" ? "bg-g-green" : "bg-g-blue")} />
              {nextState === "live" ? "Live now" : nextState === "joinable" ? "Join open" : "Next"} · <span className="max-w-48 truncate">{next.title}</span>
            </a>
          )}
          {git && hub.inside && <AskForkyPill className={cn("ml-auto", next && nextState !== "ended" && "md:ml-0")} />}
        </div>
      </HubStickyBar>
      <header id="hub-header" className={cn("relative overflow-x-clip border-b-2 border-ink", c.pastel)}>
        {git ? <CommitDrift /> : <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-40" />}
        <div className="relative mx-auto max-w-6xl px-4 pt-5 pb-3 md:pb-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            {git && (hub.inside ? <ForkyLauncher className="rise-in" /> : <Forky pose="head" size={48} className="rise-in" />)}
            <h1 className="min-w-0">
              <HubWordmark title={event.title} git={git} />
              {theme.emoji ? <span className="ml-2 text-3xl">{theme.emoji}</span> : null}
            </h1>
            {status && <span className="rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-xs font-bold">{status}</span>}
            <div className="ml-auto flex items-center gap-2">
              {access.kind === "staff" && (
                <span className="rounded-full border-2 border-ink bg-g-yellow px-3 py-1 font-mono text-xs font-bold uppercase">{STAFF_LABEL[access.role]}</span>
              )}
              {real.kind === "staff" && !hub.teamView && (
                // Only the event's team sees this: everyone, the team included, opens the hub as participants see it.
                <form action={setHubTeamViewAction.bind(null, slug, true)}>
                  <button
                    type="submit"
                    title="Open the organiser tools for this event"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border-2 border-dashed border-ink/60 bg-white/70 px-3 text-sm font-medium text-ink-muted hover:border-solid hover:border-ink hover:bg-white hover:text-ink"
                  >
                    Team view
                  </button>
                </form>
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
      {hub.inside && opensCall && next?.joinUrl && (
        // On phones the Join pill floats above the tab bar while a call is open (board 05), one tap from any tab.
        <div className={cn("pointer-events-none fixed inset-x-4 bottom-[5.75rem] z-40 flex justify-center md:hidden", dueSoon && "pr-20")}>
          <a
            href={`${base}/join?s=${next.id}`}
            target="_blank"
            rel="noreferrer"
            className="hub-toast pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-full border-2 border-ink bg-ink py-1.5 pr-1.5 pl-3 text-sm font-medium text-white shadow-[3px_3px_0_0_var(--color-g-green)]"
          >
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", nextState === "live" ? "bg-g-red" : "bg-g-green")} />
            <span className="truncate">
              {nextState === "live" ? "Live now" : `Starts in ${Math.max(1, minsTo)} min`} · {next.title}
            </span>
            <span className="shrink-0 rounded-full bg-g-blue px-3 py-0.5 text-xs font-bold">Join</span>
          </a>
        </div>
      )}
      {hub.inside && dueSoon && (
        // A task due within a day and nothing sent: Forky peeks over the tab bar's edge (board 03 · peek), tap for it.
        <Link
          href={`${base}/tasks/${dueSoon.id}`}
          aria-label={`${dueSoon.title} is due in about ${hoursLeft} ${hoursLeft === 1 ? "hour" : "hours"}`}
          className="hub-peek fixed right-7 bottom-[4.9rem] z-30 block md:hidden"
        >
          <Forky pose="peek" mood="stuck" size={80} hello={false} />
        </Link>
      )}
      {hub.inside && flips.length > 0 && <RefreshAt at={flips} />}
      {hub.inside && opensCall && <RefreshEvery ms={60_000} />}
      {git && hub.inside && <ForkyChat slug={slug} ai={forkyAiEnabled()} />}
      <HubToaster />
    </div>
  );
}

/** Loading = commit pulse (board 16 · 13): skeletons the size of the real cards, with a mint dot on the rail. */
function HubSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the hub" className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="relative h-3 max-w-md">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink/20" />
        <span className="hub-commit-dot absolute inset-0">
          <span className="absolute top-0 left-0 size-3 rounded-full border-2 border-ink bg-g-green" />
        </span>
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
