import type { EventFeatures } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { getLeaderboard, giveManualPointsAction, listManualPoints, removeManualPointsAction } from "@gdg/core/modules/hub";
import { shortWhen } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel } from "../styles";
import type { HubEvent } from "../manager";

/** The live board as staff see it (never frozen or anonymised), plus hand-given points. */
export async function PointsSection({ event, features }: { event: HubEvent; features: EventFeatures }) {
  const [board, manual] = await Promise.all([getLeaderboard(db, event.id, { limit: 50 }), listManualPoints(db, event.id)]);
  const note = !features.leaderboard
    ? "The leaderboard is off: participants don't see it (Details page)."
    : features.leaderboardFrozen
      ? `Frozen${features.leaderboardFrozenAt ? ` since ${shortWhen(new Date(features.leaderboardFrozenAt), event.timezone)}` : ""}: participants see the scores from then. This list is live.`
      : features.leaderboardVisibility === "hidden"
        ? "Only the team sees the board."
        : features.leaderboardVisibility === "anonymous"
          ? "Participants see ranks without other people's names."
          : "Participants see this board with names.";
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Points</h2>
        <p className="mt-1 text-ink-muted">{note}</p>
        {features.attendancePoints > 0 && <p className="mt-1 text-sm">Each session attended gives {features.attendancePoints} points.</p>}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className={`${panel} p-0 sm:p-0`}>
          <h3 className="border-b-2 border-ink px-4 py-3 font-medium">Live board</h3>
          {board.length === 0 ? (
            <p className="p-4 text-ink-muted">No points yet.</p>
          ) : (
            <ol className="divide-y-2 divide-ink/10">
              {board.map((r) => (
                <li key={r.userId} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-8 font-mono text-sm tabular-nums">#{r.rank}</span>
                  <span className="flex-1 truncate">{r.name}</span>
                  <span className="font-mono font-medium tabular-nums">{r.points}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="space-y-4">
          <ActionForm action={giveManualPointsAction.bind(null, event.id)} submit="Give points" className={panel}>
            <h3 className="font-medium">Give or take points</h3>
            <div>
              <label htmlFor="mp-email" className={label}>Participant&apos;s email</label>
              <input id="mp-email" name="email" type="email" required className={field} />
            </div>
            <div className="grid grid-cols-[6rem_1fr] gap-3">
              <div>
                <label htmlFor="mp-delta" className={label}>Points</label>
                <input id="mp-delta" name="delta" type="number" required min={-1000} max={1000} className={field} />
              </div>
              <div>
                <label htmlFor="mp-reason" className={label}>For</label>
                <input id="mp-reason" name="reason" required maxLength={200} placeholder="Best question in Q&A" className={field} />
              </div>
            </div>
            <p className={hint}>Use a negative number to take points away. Every change is logged.</p>
          </ActionForm>
          {manual.length > 0 && (
            <ul className={`${panel} divide-y-2 divide-ink/10 p-0 sm:p-0`}>
              {manual.map((m) => (
                <li key={m.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{m.delta > 0 ? `+${m.delta}` : m.delta}</span> {m.name} · {m.reason}
                    <span className="block font-mono text-xs text-ink-muted">{shortWhen(m.createdAt, event.timezone)}</span>
                  </span>
                  <ActionButton action={removeManualPointsAction.bind(null, event.id, m.id)} confirm="Remove these points?" tone="danger">
                    Undo
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
