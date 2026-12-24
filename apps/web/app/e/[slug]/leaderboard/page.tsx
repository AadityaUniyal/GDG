import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { getLeaderboard, pointsHistory, standingFor } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { shortWhen } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function LeaderboardPage(props: PageProps<"/e/[slug]/leaderboard">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Leaderboard params={props.params} />
    </Suspense>
  );
}

const PODIUM = [
  { place: 2, h: "h-24", cls: "bg-g-blue-pastel" },
  { place: 1, h: "h-32", cls: "bg-g-yellow" },
  { place: 3, h: "h-20", cls: "bg-g-red-pastel" },
];

async function Leaderboard({ params }: Pick<PageProps<"/e/[slug]/leaderboard">, "params">) {
  const { slug } = await params;
  const { event, user, features, isStaff, access } = await requireHubPart(slug, "leaderboard");
  // Staff always see the live board; participants see it as it was when frozen.
  const asOf = !isStaff && features.leaderboardFrozenAt ? new Date(features.leaderboardFrozenAt) : null;
  const [board, history] = await Promise.all([
    getLeaderboard(db, event.id, { asOf, limit: 100 }),
    access.kind !== "none" && access.registrationId ? pointsHistory(db, event.id, user.id) : Promise.resolve([]),
  ]);
  const me = standingFor(board, user.id);
  const anonymous = features.leaderboardVisibility === "anonymous" && !isStaff;
  const name = (r: { userId: string; name: string; rank: number }) => (r.userId === user.id ? `${r.name} (you)` : anonymous ? `Participant #${r.rank}` : r.name);
  const top = board.filter((r) => r.rank <= 3).slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-medium">Leaderboard</h2>
        <p className="mt-1 text-ink-muted">
          Points from accepted tasks{features.attendancePoints ? ", sessions attended" : ""} and points the organisers give. Ties share a place.
        </p>
        {asOf && (
          <p className="mt-3 w-fit rounded-full border-2 border-ink bg-g-blue-pastel px-3 py-1 text-sm font-medium">
            ❄ Frozen at {shortWhen(asOf, event.timezone)}: the final scores are revealed at the end.
          </p>
        )}
        {isStaff && features.leaderboardFrozen && <p className="mt-2 text-sm text-ink-muted">You&apos;re on the team, so you see live scores. Participants see the frozen board.</p>}
      </div>

      {board.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-6 text-ink-muted">No points yet. The first accepted task puts someone on top.</p>
      ) : (
        <>
          {top.length >= 3 && (
            <ol aria-label="Top three" className="mx-auto grid max-w-xl grid-cols-3 items-end gap-3">
              {PODIUM.map((p) => {
                const r = board.find((x) => x.rank === p.place) ?? top[p.place - 1];
                return (
                  <li key={p.place} className="flex flex-col items-center text-center pop-in" style={{ ["--d" as string]: `${p.place * 120}ms` }}>
                    <span className="line-clamp-2 text-sm font-medium">{name(r)}</span>
                    <span className="font-mono text-xs tabular-nums">{r.points} pts</span>
                    <div className={cn("mt-2 grid w-full place-items-center rounded-t-xl border-2 border-b-0 border-ink font-mono text-3xl font-bold", p.h, p.cls)}>{p.place}</div>
                  </li>
                );
              })}
            </ol>
          )}
          <ol className="divide-y-2 divide-ink/10 overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-white">
            {board.map((r) => (
              <li key={r.userId} className={cn("flex items-center gap-3 px-4 py-3", r.userId === user.id && "bg-g-green-pastel font-medium")}>
                <span className="w-10 font-mono text-sm tabular-nums">#{r.rank}</span>
                <span className="min-w-0 flex-1 truncate">{name(r)}</span>
                <span className="font-mono font-medium tabular-nums">{r.points}</span>
              </li>
            ))}
          </ol>
          {me.points === null && access.kind !== "none" && access.registrationId && (
            <p className="text-sm text-ink-muted">You&apos;re not on the board yet: attend a session or finish a task.</p>
          )}
        </>
      )}

      {history.length > 0 && (
        <section aria-labelledby="hist-h">
          <h3 id="hist-h" className="text-xl font-medium">Your points</h3>
          <ul className="mt-3 divide-y-2 divide-ink/10 rounded-[var(--radius-tile)] border-2 border-ink bg-white">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <span className={cn("w-14 font-mono font-bold tabular-nums", h.delta < 0 ? "text-g-red-text" : "text-g-green-text")}>{h.delta > 0 ? `+${h.delta}` : h.delta}</span>
                <span className="min-w-0 flex-1">{h.reason}</span>
                <span className="font-mono text-xs text-ink-muted">{shortWhen(h.createdAt, event.timezone)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
