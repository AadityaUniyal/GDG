import Link from "next/link";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import {
  attendedSessionIds,
  eventDayNumber,
  featuredSession,
  forkyMood,
  getBadges,
  getHomeData,
  getLeaderboard,
  istDate,
  listHubSessions,
  listTasksForParticipant,
  pickBanner,
  pointsHistory,
  sessionState,
  standingFor,
  type BoardRow,
} from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { DayBanner } from "@/components/hub/day-banner";
import { SessionCard } from "@/components/hub/session-card";
import { HubIcon } from "@/components/hub/icons";
import { Forky } from "@/components/hub/forky";
import { CountUp } from "@/components/hub/count-up";
import { Laptop } from "@/components/hub/laptop";
import { GsocBurst } from "@/components/hub/gsoc-burst";
import { dayLabel, eventDates, relative, shortWhen } from "@/lib/hub-format";
import { getHub } from "@/lib/hub";

export default function HubHome(props: PageProps<"/e/[slug]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-72 rounded-[var(--radius-card)]" />}>
      <HomeContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const TONE = {
  info: { label: "Update", cls: "bg-g-blue-pastel text-g-blue-text" },
  reminder: { label: "Reminder", cls: "bg-g-yellow-pastel text-g-yellow-text" },
  urgent: { label: "Important", cls: "bg-g-red-pastel text-g-red-text" },
  celebrate: { label: "Good news", cls: "bg-g-green-pastel text-g-green-text" },
} as const;

const DAY_MS = 86_400_000;
const tabCls = "absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase";
const cardCls = "hub-lift flex flex-1 flex-col rounded-[var(--radius-tile)] border-2 border-ink p-5";
const chip = "inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 font-mono text-[11px] font-bold";

/**
 * `?day=YYYY-MM-DD|before|after` lets the event's team see which banner (and day number) participants get on that
 * day, from the Day banners screen. Everyone else, and any other value, gets today.
 */
function previewMoment(value: string | string[] | undefined, event: { startsAt: Date; endsAt: Date }) {
  if (typeof value !== "string") return null;
  if (value === "before") return { at: new Date(event.startsAt.getTime() - DAY_MS), label: "before the event starts" };
  if (value === "after") return { at: new Date(event.endsAt.getTime() + DAY_MS), label: "after the event ends" };
  const dates = eventDates(event.startsAt, event.endsAt);
  const i = dates.indexOf(value);
  // Noon India time on that date.
  return i === -1 ? null : { at: new Date(`${value}T06:30:00Z`), label: `Day ${i + 1} · ${dayLabel(value)}` };
}

/** A points line from oldest to newest ledger rows, as an SVG path in a 100×32 box. */
function sparkPath(history: { delta: number; createdAt: Date }[]) {
  const rows = [...history].reverse();
  if (rows.length < 2) return null;
  let total = 0;
  const pts = [0, ...rows.map((r) => (total += r.delta))];
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${((i / (pts.length - 1)) * 100).toFixed(1)} ${(30 - ((p - min) / (max - min || 1)) * 28).toFixed(1)}`).join(" ");
}

function rankOf(board: BoardRow[], userId: string) {
  return board.find((r) => r.userId === userId)?.rank ?? null;
}

async function HomeContent({ params, searchParams }: Pick<PageProps<"/e/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const { event, user, access, features, theme } = await getHub(slug);
  if (access.kind === "none" || !user) return null;
  const now = new Date();
  const registrationId = access.registrationId;
  const [sessions, attended] = await Promise.all([
    features.agenda ? listHubSessions(db, event.id) : Promise.resolve([]),
    attendedSessionIds(db, registrationId),
  ]);
  const session = featuredSession(sessions, now);
  const showBoard = features.leaderboard && (features.leaderboardVisibility !== "hidden" || access.kind === "staff");
  const asOf = access.kind === "staff" ? null : features.leaderboardFrozenAt ? new Date(features.leaderboardFrozenAt) : null;
  const yesterday = new Date((asOf ?? now).getTime() - DAY_MS);
  const [home, board, boardBefore, history, myTasks, stickers] = await Promise.all([
    getHomeData(db, { eventId: event.id, userId: user.id, registrationId, sessionId: session?.id ?? null, now }),
    showBoard ? getLeaderboard(db, event.id, { asOf }) : Promise.resolve([]),
    showBoard && registrationId ? getLeaderboard(db, event.id, { asOf: yesterday }) : Promise.resolve([]),
    showBoard && registrationId ? pointsHistory(db, event.id, user.id) : Promise.resolve([]),
    features.challenges && registrationId ? listTasksForParticipant(db, event.id, user.id, now) : Promise.resolve([]),
    registrationId ? getBadges(db, { eventId: event.id, userId: user.id, registrationId, attendancePoints: features.attendancePoints }) : Promise.resolve(null),
  ]);
  const preview = access.kind === "staff" ? previewMoment((await searchParams).day, event) : null;
  const bannerAt = preview?.at ?? now;
  const banner = pickBanner(home.days, event, bannerAt);
  const day = eventDayNumber(event, bannerAt);
  const standing = standingFor(board, user.id);
  const before = rankOf(boardBefore, user.id);
  const climbed = standing.rank && before ? before - standing.rank : standing.rank && !before ? null : 0;
  const ahead = standing.rank && standing.rank > 1 ? board.find((r) => r.rank === standing.rank! - 1) : null;
  const toPass = ahead && standing.points !== null ? ahead.points - standing.points + 1 : null;
  const spark = sparkPath(history.filter((h) => !asOf || h.createdAt <= asOf));
  const git = theme.skin === "git";
  // Forky reacts to this participant's own state; a team preview of another day shows that day's mood only.
  const forky = git
    ? preview
      ? { mood: banner?.mood ?? "happy", why: "that day's mood" }
      : forkyMood({
          now,
          event,
          tasks: myTasks.filter((t) => !t.dueAt || t.dueAt > now).map((t) => ({ dueAt: t.dueAt, status: t.submission?.status ?? null })),
          sessionLive: session ? sessionState(session, now) === "live" : false,
          climbed,
          latestPoints: history[0] ?? null,
          dayMood: banner?.mood ?? null,
        })
    : null;
  const base = `/e/${slug}`;
  const dates = eventDates(event.startsAt, event.endsAt);
  const sessionDays = new Set(sessions.map((s) => istDate(s.startsAt)));
  const sessionNumber = session ? sessions.findIndex((s) => s.id === session.id) + 1 : 0;
  const task = home.nextTask;
  const taskShare =
    task?.dueAt && task.opensAt ? Math.min(1, Math.max(0, (now.getTime() - task.opensAt.getTime()) / (task.dueAt.getTime() - task.opensAt.getTime()))) : null;
  const left = task?.dueAt ? task.dueAt.getTime() - now.getTime() : null;
  const dueTone = left === null ? "" : left < 3 * 3_600_000 ? "red" : left < DAY_MS ? "yellow" : "green";

  return (
    <div className="space-y-10">
      {preview && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 border-dashed border-ink bg-white px-4 py-2 text-sm">
          <span>
            <strong>Preview:</strong> the banner participants see {preview.label.startsWith("Day") ? "on " : ""}
            {preview.label}. Only the team can preview.
          </span>
          <Link href={base} className="ml-auto font-medium underline underline-offset-4">
            Back to today
          </Link>
        </p>
      )}
      <DayBanner
        banner={banner}
        day={day}
        git={git}
        forky={forky ?? undefined}
        slug={slug}
        fallback={{ title: event.title, colour: theme.colour }}
        journey={{ dates, today: istDate(bannerAt), sessionDays }}
      />

      <div className="stagger grid gap-x-5 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        {session ? (
          <SessionCard
            session={session}
            number={sessionNumber}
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
          <section className="relative flex flex-col pt-8">
            <span className={cn(tabCls, "bg-g-blue-pastel")}>Sessions</span>
            <div className={cn(cardCls, "bg-white")}>
              <p className="text-lg font-bold">No sessions scheduled yet</p>
              <p className="mt-1 text-sm text-ink-muted">The organisers will add them here, with a Join button when it&apos;s time.</p>
            </div>
          </section>
        ) : null}

        {features.challenges && (
          <section className="relative flex flex-col pt-8" aria-label="Your next task">
            <span className={cn(tabCls, "bg-g-green-pastel")}>Your next task</span>
            <div className={cn(cardCls, "bg-white")}>
              {task ? (
                <>
                  <p className="flex items-start gap-2 text-xl leading-snug font-bold tracking-tight">
                    <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-full border-2 border-g-green-text" />
                    {task.title}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className={cn(chip, "border-g-blue-text/40 bg-g-blue-pastel text-g-blue-text")}>{task.kind}</span>
                    <span className={cn(chip, "border-g-yellow-text/40 bg-g-yellow-pastel text-g-yellow-text")}>+{task.points} pts</span>
                    {task.status && (
                      <span className={cn(chip, "border-ink/30 bg-off-white text-ink")}>{task.status === "changes_requested" ? "changes asked" : task.status.replace("_", " ")}</span>
                    )}
                  </div>
                  {task.dueAt && (
                    <>
                      <p className={cn("mt-4 flex items-center gap-1.5 text-sm font-medium", dueTone === "red" ? "text-g-red-text" : dueTone === "yellow" ? "text-g-yellow-text" : "text-g-green-text")}>
                        <HubIcon name="clock" size={15} /> Due {relative(task.dueAt, now)} · {shortWhen(task.dueAt, event.timezone)}
                      </p>
                      {taskShare !== null && (
                        <div className="mt-2">
                          <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-off-white" role="img" aria-label={`${Math.round(taskShare * 100)}% of the time used`}>
                            <div
                              className={cn("hub-bar h-full", dueTone === "red" ? "hub-stripe bg-g-red" : dueTone === "yellow" ? "bg-g-yellow" : "bg-g-green")}
                              style={{ width: `${Math.max(4, taskShare * 100)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-right font-mono text-[11px] text-ink-muted">{Math.round(taskShare * 100)}% of time used</p>
                        </div>
                      )}
                    </>
                  )}
                  <Link
                    href={`${base}/tasks/${task.id}`}
                    className="mt-auto inline-flex min-h-11 w-fit items-center gap-2 self-start rounded-full border-2 border-ink bg-ink px-5 font-bold text-white shadow-[4px_4px_0_0_var(--color-g-green)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-x-1 active:translate-y-1 active:shadow-none"
                    style={{ marginTop: "1.25rem" }}
                  >
                    {task.status ? "View your submission" : task.kind === "contribution" ? "Submit your PR link" : "Open the task"}
                  </Link>
                </>
              ) : (
                <div className="flex flex-1 flex-col">
                  <div className="flex items-center gap-3">
                    {git && <Forky mood="sleepy" size={64} loop={3} className="shrink-0" />}
                    <div>
                      <p className="text-lg font-bold">All caught up</p>
                      <p className="text-sm text-ink-muted">New tasks show here when they open.</p>
                    </div>
                  </div>
                  <pre className="mt-4 overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-xs leading-relaxed text-g-green-pastel">
                    <span className="text-g-green">$</span> git log --tasks{"\n"}
                    <span className="text-white/70">nothing to commit, working tree clean</span>
                  </pre>
                  <Link href={`${base}/tasks`} className="mt-auto pt-4 font-medium underline underline-offset-4">
                    All tasks <span aria-hidden>→</span>
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {showBoard && (
          <section className="relative flex flex-col pt-8" aria-label="Your standing">
            <span className={cn(tabCls, "bg-g-yellow")}>{features.leaderboardFrozen ? "Your rank · frozen" : "Your rank"}</span>
            <div className={cn(cardCls, "bg-g-yellow-pastel")}>
              {standing.points !== null ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-6xl leading-none font-black tracking-tight tabular-nums">#{standing.rank}</p>
                      <p className="mt-2 text-sm text-ink-muted">of {standing.players} {standing.players === 1 ? "player" : "players"}</p>
                    </div>
                    {git && <Forky mood={climbed && climbed > 0 ? "climbing" : "happy"} size={64} />}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {climbed !== 0 && climbed !== null && (
                      <span className={cn(chip, climbed > 0 ? "border-g-green-text/40 bg-g-green-pastel text-g-green-text" : "border-g-red-text/40 bg-g-red-pastel text-g-red-text")}>
                        {climbed > 0 ? "▲" : "▼"} {Math.abs(climbed)} today
                      </span>
                    )}
                    <span className={cn(chip, "border-ink bg-white text-ink")}>
                      <CountUp value={standing.points} suffix=" pts" storageKey={`${slug}:${user.id}`} />
                    </span>
                  </div>
                  {spark && (
                    <svg viewBox="-2 -2 104 36" className="mt-3 h-12 w-full overflow-visible" role="img" aria-label="Your points over the event">
                      <path d={spark} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                      <circle cx={100} cy={spark.split(" ").at(-1)} r={3} fill="var(--color-g-yellow)" stroke="var(--color-ink)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                  <p className="mt-auto pt-3 text-sm font-medium text-g-yellow-text">
                    {toPass && ahead ? `${toPass} pts to pass #${ahead.rank}` : standing.rank === 1 ? "You're at the top. Keep it." : ""}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-bold">{registrationId ? "No points yet" : "You're on the team"}</p>
                  <p className="mt-1 text-sm text-ink-muted">{registrationId ? "Attend a session or finish a task to get on the board." : "Team members aren't ranked."}</p>
                </>
              )}
              <Link href={`${base}/leaderboard`} className="mt-2 inline-flex min-h-8 items-center gap-1 font-medium underline underline-offset-4">
                See the leaderboard <span aria-hidden>→</span>
              </Link>
            </div>
          </section>
        )}
      </div>

      <div className="grid gap-x-5 gap-y-8 lg:grid-cols-[1fr_1.4fr]">
        {features.agenda && registrationId && sessions.length > 0 && (
          <section className="relative flex flex-col pt-8" aria-label="Your checks">
            <span className={cn(tabCls, "bg-g-green-pastel")}>Your checks</span>
            <div className={cn(cardCls, "bg-white")}>
              <p className="text-2xl font-bold tracking-tight">
                {sessions.filter((s) => attended.has(s.id)).length} of {sessions.length} sessions
              </p>
              <p className="mt-1 text-sm text-ink-muted">Each session you attend is a passed check.</p>
              <ul className="mt-4 space-y-2">
                {sessions.map((s, i) => {
                  const st = sessionState(s, now);
                  const ok = attended.has(s.id);
                  return (
                    <li key={s.id} className="flex items-center gap-2.5 font-mono text-sm">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full border-2 text-[10px] font-black",
                          ok ? "border-ink bg-g-green text-white" : st === "live" ? "border-ink bg-g-yellow" : st === "ended" ? "border-ink/40 bg-off-white" : "border-dashed border-ink/50",
                        )}
                      >
                        {ok ? "✓" : st === "live" ? "•" : ""}
                      </span>
                      <span className={cn("truncate", !ok && st !== "live" && "text-ink-muted")}>
                        Session {i + 1} · {dayLabel(istDate(s.startsAt))}
                      </span>
                      <span className="sr-only">{ok ? "attended" : st === "live" ? "live now" : st === "ended" ? "missed" : "ahead"}</span>
                      {st === "live" && !ok && <span className={cn(chip, "border-g-yellow-text/40 bg-g-yellow-pastel text-g-yellow-text")}>running</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        {features.announcements && (
          <section className="relative flex flex-col pt-8 lg:col-start-2" aria-labelledby="news-h">
            <span id="news-h" className={cn(tabCls, "bg-g-red-pastel")}>Announcements</span>
            <div className={cn(cardCls, "bg-white")}>
              {home.news.length === 0 ? (
                <div className="flex items-center gap-3 text-ink-muted">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-g-green text-white">
                    <HubIcon name="check" size={18} strokeWidth={3} />
                  </span>
                  Nothing yet. Updates from the organisers will appear here.
                </div>
              ) : (
                <ul className="space-y-4">
                  {home.news.map((n) => {
                    const t = TONE[n.tone as keyof typeof TONE] ?? TONE.info;
                    return (
                      <li key={n.id} className="flex gap-3">
                        <span aria-hidden className="mt-0.5 text-ink">
                          {n.pinned ? <HubIcon name="pin" size={18} /> : <span className="mt-1 block size-3.5 rounded-full border-2 border-ink" />}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 font-bold">
                            {n.title}
                            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", t.cls)}>{n.pinned ? "Pinned" : t.label}</span>
                          </p>
                          {n.body && <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-line text-ink-muted">{n.body}</p>}
                          {n.publishedAt && <p className="mt-0.5 font-mono text-[11px] text-ink-muted">{relative(n.publishedAt, now)}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>

      {(stickers || git) && (
        <div className="grid items-start gap-x-5 gap-y-8 lg:grid-cols-[1fr_auto]">
          {stickers && <Laptop sheet={stickers} userId={user.id} slug={slug} git={git} />}
          {git && (
            <div className="justify-self-center pt-8 lg:col-start-2">
              <GsocBurst year={event.startsAt.getUTCFullYear()} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
