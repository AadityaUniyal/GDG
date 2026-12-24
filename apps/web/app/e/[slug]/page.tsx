import Link from "next/link";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { attendedSessionIds, eventDayNumber, featuredSession, getHomeData, getLeaderboard, listHubSessions, pickBanner, standingFor } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { DayBanner } from "@/components/hub/day-banner";
import { SessionCard } from "@/components/hub/session-card";
import { relative, shortWhen } from "@/lib/hub-format";
import { getHub } from "@/lib/hub";

export default function HubHome(props: PageProps<"/e/[slug]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-72 rounded-[var(--radius-card)]" />}>
      <HomeContent params={props.params} />
    </Suspense>
  );
}

const TONE = {
  info: { label: "Update", cls: "bg-g-blue-pastel" },
  reminder: { label: "Reminder", cls: "bg-g-green-pastel" },
  urgent: { label: "Important", cls: "bg-g-red-pastel" },
  celebrate: { label: "Good news", cls: "bg-g-yellow-pastel" },
} as const;

const card = "flex h-full flex-col rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5";

async function HomeContent({ params }: Pick<PageProps<"/e/[slug]">, "params">) {
  const { slug } = await params;
  const { event, user, access, features, theme } = await getHub(slug);
  if (access.kind === "none") return null;
  const now = new Date();
  const registrationId = access.registrationId;
  const [sessions, attended] = await Promise.all([
    features.agenda ? listHubSessions(db, event.id) : Promise.resolve([]),
    attendedSessionIds(db, registrationId),
  ]);
  const session = featuredSession(sessions, now);
  const showBoard = features.leaderboard && (features.leaderboardVisibility !== "hidden" || access.kind === "staff");
  const [home, board] = await Promise.all([
    getHomeData(db, { eventId: event.id, userId: user.id, registrationId, sessionId: session?.id ?? null, now }),
    showBoard ? getLeaderboard(db, event.id, { asOf: access.kind === "staff" ? null : features.leaderboardFrozenAt ? new Date(features.leaderboardFrozenAt) : null }) : Promise.resolve([]),
  ]);
  const banner = pickBanner(home.days, event, now);
  const day = eventDayNumber(event, now);
  const standing = standingFor(board, user.id);
  const git = theme.skin === "git";
  const base = `/e/${slug}`;

  return (
    <div className="space-y-8">
      <DayBanner banner={banner} day={day} git={git} fallback={{ title: event.title, colour: theme.colour }} />

      <div className="stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {session ? (
          <SessionCard
            session={session}
            slug={slug}
            eventTitle={event.title}
            timezone={event.timezone}
            attended={attended.has(session.id)}
            canAttend={registrationId !== null}
            attendancePoints={features.attendancePoints}
            now={now}
            feature
          />
        ) : features.agenda ? (
          <div className={card}>
            <p className="font-mono text-xs uppercase text-ink-muted">Sessions</p>
            <p className="mt-2 text-lg font-medium">No sessions scheduled yet</p>
            <p className="mt-1 text-sm text-ink-muted">The organisers will add them here, with a Join button when it&apos;s time.</p>
          </div>
        ) : null}

        {features.challenges && (
          <div className={cn(card, "bg-g-green-pastel/50")}>
            <p className="font-mono text-xs uppercase text-ink-muted">Your next task</p>
            {home.nextTask ? (
              <>
                <p className="mt-2 text-lg font-medium">{home.nextTask.title}</p>
                <p className="mt-1 text-sm">
                  {home.nextTask.points} points
                  {home.nextTask.status ? ` · ${home.nextTask.status === "changes_requested" ? "changes asked" : home.nextTask.status}` : ""}
                </p>
                {home.nextTask.dueAt && (
                  <p
                    className={cn(
                      "mt-3 w-fit rounded-full border-2 border-ink px-3 py-0.5 font-mono text-xs font-bold",
                      home.nextTask.dueAt.getTime() - now.getTime() < 3 * 3_600_000 ? "bg-g-red text-white" : home.nextTask.dueAt.getTime() - now.getTime() < 86_400_000 ? "bg-g-yellow" : "bg-white",
                    )}
                  >
                    Due {relative(home.nextTask.dueAt, now)} · {shortWhen(home.nextTask.dueAt, event.timezone)}
                  </p>
                )}
                <Link href={`${base}/tasks/${home.nextTask.id}`} className="mt-auto pt-4 font-medium underline underline-offset-4">
                  {home.nextTask.status ? "View your submission" : "Start this task"} <span aria-hidden>→</span>
                </Link>
              </>
            ) : (
              <>
                <p className="mt-2 text-lg font-medium">All caught up</p>
                <p className="mt-1 text-sm text-ink-muted">New tasks show here when they open.</p>
                <Link href={`${base}/tasks`} className="mt-auto pt-4 font-medium underline underline-offset-4">
                  All tasks <span aria-hidden>→</span>
                </Link>
              </>
            )}
          </div>
        )}

        {showBoard && (
          <div className={cn(card, "bg-g-yellow-pastel/50")}>
            <p className="font-mono text-xs uppercase text-ink-muted">Your standing{features.leaderboardFrozen ? " · board frozen" : ""}</p>
            {standing.points !== null ? (
              <>
                <p className="mt-2 text-5xl font-medium tabular-nums">
                  #{standing.rank}
                  <span className="ml-2 align-middle text-base font-normal text-ink-muted">of {standing.players}</span>
                </p>
                <p className="mt-1 font-mono text-sm tabular-nums">{standing.points} points</p>
              </>
            ) : (
              <>
                <p className="mt-2 text-lg font-medium">{registrationId ? "No points yet" : "You're on the team"}</p>
                <p className="mt-1 text-sm text-ink-muted">
                  {registrationId ? "Attend a session or finish a task to get on the board." : "Team members aren't ranked."}
                </p>
              </>
            )}
            <Link href={`${base}/leaderboard`} className="mt-auto pt-4 font-medium underline underline-offset-4">
              See the leaderboard <span aria-hidden>→</span>
            </Link>
          </div>
        )}
      </div>

      {features.announcements && (
        <section aria-labelledby="news-h">
          <h2 id="news-h" className="text-2xl font-medium">Announcements</h2>
          {home.news.length === 0 ? (
            <p className="mt-3 rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">Nothing yet. Updates from the organisers will appear here.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {home.news.map((n) => {
                const t = TONE[n.tone as keyof typeof TONE] ?? TONE.info;
                return (
                  <li key={n.id} className={cn("rounded-[var(--radius-tile)] border-2 border-ink p-4", t.cls)}>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase">
                      <span className="rounded-full border-2 border-ink bg-white px-2 py-0.5">{n.pinned ? "Pinned" : t.label}</span>
                      {n.publishedAt && <span className="text-ink-muted">{relative(n.publishedAt, now)}</span>}
                    </div>
                    <p className="mt-2 font-medium">{n.title}</p>
                    {n.body && <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{n.body}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
