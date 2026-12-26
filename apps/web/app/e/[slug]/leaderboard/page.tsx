import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { db } from "@gdg/core/lib/db";
import { attendanceByUser, getLeaderboard, istDate, listHubSessions, pointsHistory, standingFor, type BoardRow } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubAvatar } from "@/components/hub/avatar";
import { HubIcon } from "@/components/hub/icons";
import { Forky } from "@/components/hub/forky";
import { FlipList, RefreshEvery, UpdatedAgo } from "@/components/hub/live";
import { CountUp } from "@/components/hub/count-up";
import { shortWhen } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function LeaderboardPage(props: PageProps<"/e/[slug]/leaderboard">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Leaderboard params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const RANGES = [
  { key: "all", label: "Overall" },
  { key: "week", label: "Last 7 days" },
  { key: "today", label: "Today" },
] as const;
type Range = (typeof RANGES)[number]["key"];

const DAY = 24 * 60 * 60 * 1000;

/** Start of the window a range covers (IST days, like the rest of the hub), or null for the whole event. */
function sinceFor(range: Range, now: Date) {
  if (range === "all") return null;
  const today = new Date(`${istDate(now)}T00:00:00+05:30`);
  return range === "today" ? today : new Date(today.getTime() - 6 * DAY);
}

/** Podium order left to right: #2, #1, #3 (board 06). */
const PODIUM = [
  { at: 1, h: "h-20", block: "bg-g-blue-pastel", d: 150 },
  { at: 0, h: "h-28", block: "bg-g-yellow", d: 0 },
  { at: 2, h: "h-14", block: "bg-g-red-pastel", d: 300 },
];

/** Rank movement against the same board 24 hours earlier: positive = climbed. */
function moves(now: BoardRow[], before: BoardRow[]) {
  const prev = new Map(before.map((r) => [r.userId, r.rank]));
  return new Map(now.map((r) => [r.userId, prev.has(r.userId) ? prev.get(r.userId)! - r.rank : ("new" as const)]));
}

async function Leaderboard({ params, searchParams }: Pick<PageProps<"/e/[slug]/leaderboard">, "params" | "searchParams">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { event, user, features, isStaff, access, theme } = await requireHubPart(slug, "leaderboard");
  const git = theme.skin === "git";
  const range: Range = RANGES.some((r) => r.key === sp.range) ? (sp.range as Range) : "all";
  const base = `/e/${slug}/leaderboard`;
  const now = new Date();
  // Staff always see the live board; participants see it as it was when frozen.
  const asOf = !isStaff && features.leaderboardFrozenAt ? new Date(features.leaderboardFrozenAt) : null;
  const since = sinceFor(range, asOf ?? now);
  const registered = access.kind !== "none" && Boolean(access.registrationId);
  const [board, before, history, attended, sessions] = await Promise.all([
    getLeaderboard(db, event.id, { asOf, since, limit: 100 }),
    range === "all" ? getLeaderboard(db, event.id, { asOf: new Date((asOf ?? now).getTime() - DAY), limit: 100 }) : Promise.resolve([]),
    registered ? pointsHistory(db, event.id, user.id) : Promise.resolve([]),
    attendanceByUser(db, event.id),
    listHubSessions(db, event.id),
  ]);
  const me = standingFor(board, user.id);
  const delta = range === "all" ? moves(board, before) : null;
  const anonymous = features.leaderboardVisibility === "anonymous" && !isStaff;
  const name = (r: BoardRow) => (r.userId === user.id ? `${r.name} (you)` : anonymous ? `Participant #${r.rank}` : r.name);
  const avatarName = (r: BoardRow) => (anonymous && r.userId !== user.id ? "#" : r.name);
  const topPoints = Math.max(1, board[0]?.points ?? 1);
  // Check dots: one per session that has started, newest last, at most eight.
  const started = sessions.filter((s) => s.startsAt <= (asOf ?? now)).slice(-8);
  const mine = board.find((r) => r.userId === user.id);
  const ahead = mine ? [...board].reverse().find((r) => r.points > mine.points) : undefined;
  const toPass = mine && ahead ? ahead.points - mine.points + 1 : null;

  return (
    <div className="space-y-6">
      {/* The yellow world (board 06): the board lives on its own colour so it reads as the "game" part of the hub. */}
      <section className="relative overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-g-yellow-pastel p-5 shadow-hard md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Leaderboard</h2>
            <p className="mt-1 max-w-prose text-ink-muted">
              Points from accepted tasks{features.attendancePoints ? ", sessions attended" : ""} and points the organisers give. Ties share a place.
            </p>
            {!asOf && (
              // A live board stays current on its own: it re-reads every minute while you're looking at it.
              <p className="mt-2 flex items-center gap-2 text-xs font-medium text-ink-muted">
                <span aria-hidden className="size-2 rounded-full bg-g-green" />
                <UpdatedAgo at={now.toISOString()} />
                <RefreshEvery ms={60_000} />
              </p>
            )}
          </div>
          <nav aria-label="Time range" className="flex rounded-full border-2 border-ink bg-white p-1">
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={r.key === "all" ? base : `${base}?range=${r.key}`}
                aria-current={range === r.key ? "page" : undefined}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-150",
                  range === r.key ? "bg-ink text-white" : "hover:bg-g-yellow-pastel",
                )}
              >
                {r.label}
              </Link>
            ))}
          </nav>
        </div>
        {asOf && (
          <p className="mt-4 flex w-fit items-center gap-2 rounded-full border-2 border-ink bg-g-blue-pastel px-3 py-1 text-sm font-medium">
            <span aria-hidden="true">❄</span> Frozen at {shortWhen(asOf, event.timezone)}: the final scores are revealed at the end.
          </p>
        )}
        {isStaff && features.leaderboardFrozen && <p className="mt-2 text-sm text-ink-muted">You&apos;re on the team, so you see live scores. Participants see the frozen board.</p>}

        {board.length >= 3 && (
          <ol aria-label="Top three" className="mx-auto mt-8 grid max-w-lg grid-cols-3 items-end gap-2 md:gap-4">
            {PODIUM.map((p) => {
              const r = board[p.at];
              const first = p.at === 0;
              return (
                <li key={r.userId} className="flex min-w-0 flex-col items-center text-center">
                  <div className="relative">
                    {first && !git && (
                      <svg aria-hidden="true" viewBox="0 0 32 20" className="hub-crown absolute -top-5 left-1/2 w-9 -translate-x-1/2">
                        <path d="M2 18 L4 5 L11 11 L16 2 L21 11 L28 5 L30 18 Z" fill="var(--color-g-yellow)" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                    )}
                    <HubAvatar id={r.userId} name={avatarName(r)} size={first ? "lg" : "md"} />
                  </div>
                  <span className="mt-2 line-clamp-2 text-sm font-semibold">{name(r)}</span>
                  <span className="text-xs tabular-nums text-ink-muted">{r.points} pts</span>
                  <div
                    className={cn("hub-podium mt-2 flex w-full flex-col items-center justify-center rounded-t-xl border-2 border-b-0 border-ink text-3xl font-bold", p.h, p.block)}
                    style={{ "--d": `${p.d}ms` } as CSSProperties}
                  >
                    {/* The git skin crowns Forky instead of the avatar (board 06): it stands on the #1 block. */}
                    {first && git && (
                      <span className="hub-crown -mb-1 block">
                        <Forky pose="crowned" mood="happy" size={88} title="Forky, wearing the crown for first place" />
                      </span>
                    )}
                    <span className={cn(first && git && "text-2xl leading-none")}>
                      <span className="sr-only">Place </span>
                      {r.rank}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {board.length === 0 ? (
        <div className="flex items-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed border-ink bg-white p-6">
          <Forky mood="sleepy" size={56} loop={3} className="shrink-0" />
          <div>
            <p className="font-semibold">{range === "all" ? "No points yet." : range === "today" ? "No points given today yet." : "No points in the last 7 days."}</p>
            <p className="text-sm text-ink-muted">The first accepted task puts someone on top.</p>
          </div>
        </div>
      ) : (
        <FlipList aria-label="Everyone" className="overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-hard">
          {board.map((r, i) => {
            const isMe = r.userId === user.id;
            const move = delta?.get(r.userId);
            const came = attended.get(r.userId);
            return (
              <li
                key={r.userId}
                data-flip={r.userId}
                id={isMe ? "me" : undefined}
                className={cn("flex scroll-mt-24 items-center gap-3 border-ink/10 px-3 py-3 md:px-4", i > 0 && "border-t-2", isMe && "bg-g-green-pastel")}
              >
                <span className="w-9 text-right text-sm font-bold tabular-nums">#{r.rank}</span>
                <HubAvatar id={r.userId} name={avatarName(r)} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("truncate", isMe ? "font-bold" : "font-medium")}>{name(r)}</span>
                    {move !== undefined && <Move value={move} />}
                    {isMe && toPass && <span className="hidden shrink-0 text-xs font-medium text-g-green-text sm:inline">{toPass} pts to pass #{ahead!.rank}</span>}
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                      <span
                        className={cn("hub-bar block h-full rounded-full", isMe ? "bg-g-green" : "bg-g-blue")}
                        style={{ width: `${Math.max(4, (r.points / topPoints) * 100)}%`, "--d": `${Math.min(i, 10) * 40}ms` } as CSSProperties}
                      />
                    </span>
                    {started.length > 0 && (
                      <span className="hidden items-center gap-1 sm:flex" title={`${came?.size ?? 0} of ${started.length} sessions`}>
                        {started.map((s) => (
                          <span key={s.id} aria-hidden="true" className={cn("size-2 rounded-full border border-ink", came?.has(s.id) ? "bg-g-green" : "bg-white")} />
                        ))}
                        <span className="sr-only">
                          {came?.size ?? 0} of {started.length} sessions attended
                        </span>
                      </span>
                    )}
                  </div>
                </div>
                <span className="w-14 text-right font-bold tabular-nums">
                  {isMe && range === "all" ? <CountUp value={r.points} gainAt="left" storageKey={`${slug}:${user.id}`} /> : r.points}
                  <span className="block text-xs font-normal text-ink-muted">pts</span>
                </span>
              </li>
            );
          })}
        </FlipList>
      )}

      {/* Your row, always in reach (board 06): sticky above the phone bar, with the gap to the next place. Only on boards
          long enough to scroll past it. */}
      {mine && board.length > 6 && (
        <div className="sticky bottom-24 z-10 flex items-center gap-3 rounded-full border-2 border-ink bg-g-green-pastel px-4 py-2 shadow-hard md:bottom-4">
          <span className="font-bold tabular-nums">#{mine.rank}</span>
          <span className="min-w-0 flex-1 truncate text-sm">
            {toPass ? (
              <>
                <b className="tabular-nums">{toPass} pts</b> to pass #{ahead!.rank}
              </>
            ) : (
              "You're on top. Keep going."
            )}
          </span>
          <a href="#me" className="flex items-center gap-1 rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-medium hover:bg-off-white">
            Jump to me <HubIcon name="arrow" size={14} />
          </a>
        </div>
      )}
      {me.points === null && registered && (
        <p className="text-sm text-ink-muted">You&apos;re not on this board yet: attend a session or finish a task.</p>
      )}

      {history.length > 0 && (
        <section aria-labelledby="hist-h" className="rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-hard">
          <h3 id="hist-h" className="flex items-center gap-2 border-b-2 border-ink px-4 py-3 text-lg font-bold">
            <HubIcon name="chart" size={18} /> Your points
          </h3>
          <ul className="divide-y-2 divide-ink/10">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <span className={cn("w-14 font-bold tabular-nums", h.delta < 0 ? "text-g-red-text" : "text-g-green-text")}>{h.delta > 0 ? `+${h.delta}` : h.delta}</span>
                <span className="min-w-0 flex-1">{h.reason}</span>
                <span className="text-xs text-ink-muted">{shortWhen(h.createdAt, event.timezone)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Move({ value }: { value: number | "new" }) {
  if (value === "new") return <span className="rounded-full border border-ink bg-g-blue-pastel px-1.5 text-[11px] font-bold">NEW</span>;
  if (value === 0) return null;
  const up = value > 0;
  return (
    <span className={cn("text-xs font-bold tabular-nums", up ? "text-g-green-text" : "text-g-red-text")}>
      <span aria-hidden="true">{up ? "▲" : "▼"}</span>
      {Math.abs(value)}
      <span className="sr-only"> {up ? "places up" : "places down"} since yesterday</span>
    </span>
  );
}
