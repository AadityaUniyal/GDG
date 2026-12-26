import type { EventFeatures } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { getLeaderboard, giveManualPointsAction, listManualPoints, removeManualPointsAction, saveLeaderboardAction } from "@gdg/core/modules/hub";
import { shortWhen } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel, toggle } from "../styles";
import type { HubEvent } from "../manager";

/**
 * The live board as staff see it (never frozen or anonymised), plus hand-given points. Organisers also choose what
 * participants see and can freeze the board (say, before the final reveal); mentors only read.
 */
export async function PointsSection({ event, features, canEdit }: { event: HubEvent; features: EventFeatures; canEdit: boolean }) {
  const [board, manual] = await Promise.all([getLeaderboard(db, event.id, { limit: 50 }), listManualPoints(db, event.id)]);
  const note = !features.leaderboard
    ? `The leaderboard is off: participants don't see it.${canEdit ? " Switch it on under Set-up › Hub settings." : ""}`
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
          {canEdit && features.leaderboard && (
            <ActionForm action={saveLeaderboardAction.bind(null, event.id)} submit="Save board settings" variant="secondary" className={panel}>
              <h3 className="font-medium">What participants see</h3>
              <div>
                <label htmlFor="lb-vis" className={label}>Who sees the board</label>
                <select id="lb-vis" name="visibility" defaultValue={features.leaderboardVisibility} className={field}>
                  <option value="public">Everyone, with names</option>
                  <option value="anonymous">Everyone, without other people&apos;s names</option>
                  <option value="hidden">Only the team</option>
                </select>
              </div>
              <label className={toggle}>
                <input type="checkbox" name="frozen" defaultChecked={features.leaderboardFrozen} className="mt-0.5 size-5 shrink-0 accent-ink" />
                <span>
                  Freeze the board
                  <span className={`${hint} block font-normal`}>Participants keep seeing the scores from the moment you freeze it. Points still count here.</span>
                </span>
              </label>
            </ActionForm>
          )}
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
            <label className={toggle}>
              <input type="checkbox" name="helper" className="mt-0.5 size-5 shrink-0 accent-ink" />
              <span>
                They helped other participants
                <span className={`${hint} block font-normal`}>Also gives them the Helper sticker on their laptop.</span>
              </span>
            </label>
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
