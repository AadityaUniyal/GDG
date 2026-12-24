import Link from "next/link";
import { cn } from "@gdg/ui/ui/cn";
import { db } from "@gdg/core/lib/db";
import { listSubmissions, reviewAction } from "@gdg/core/modules/hub";
import { shortWhen } from "@/lib/hub-format";
import { ActionForm } from "../kit";
import { field, label, panel } from "../styles";
import type { HubEvent } from "../manager";

const FILTERS = [
  ["pending", "Waiting"],
  ["changes_requested", "Changes asked"],
  ["accepted", "Accepted"],
  ["rejected", "Rejected"],
  ["all", "All"],
] as const;
type Filter = (typeof FILTERS)[number][0];

const STATUS_BG: Record<string, string> = { pending: "bg-g-yellow-pastel", accepted: "bg-g-green-pastel", rejected: "bg-g-red-pastel", changes_requested: "bg-g-blue-pastel" };

/** The review queue: oldest waiting first. Accepting writes the points; anything else removes them. */
export async function ReviewSection({ event, status, basePath }: { event: HubEvent; status?: string; basePath: string }) {
  const filter: Filter = FILTERS.some(([k]) => k === status) ? (status as Filter) : "pending";
  const rows = await listSubmissions(db, event.id, filter);
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-medium">Review submissions</h2>
        <p className="mt-1 text-ink-muted">Accept to give points (you can change the amount). Asking for changes or rejecting needs a note, which the participant sees.</p>
      </div>
      <nav aria-label="Filter submissions" className="flex flex-wrap gap-2">
        {FILTERS.map(([k, text]) => (
          <Link
            key={k}
            href={`${basePath}?s=review&status=${k}`}
            aria-current={k === filter ? "page" : undefined}
            className={cn("rounded-full border-2 px-3 py-1 text-sm font-medium", k === filter ? "border-ink bg-ink text-white" : "border-ink bg-white hover:bg-off-white")}
          >
            {text}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">
          {filter === "pending" ? "Nothing waiting. Nice and tidy." : "Nothing here."}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className={panel}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase ${STATUS_BG[r.status] ?? ""}`}>{r.status.replace("_", " ")}</span>
                <span className="font-mono text-xs text-ink-muted">
                  {shortWhen(r.updatedAt, event.timezone)} · attempt {r.attempts}
                </span>
              </div>
              <p className="mt-1 font-medium">
                {r.userName} <span className="font-normal text-ink-muted">· {r.taskTitle}</span>
              </p>
              <p className="text-sm text-ink-muted">{r.userEmail}</p>
              {r.url && (
                <p className="mt-2">
                  <a href={r.url} target="_blank" rel="noreferrer" className="font-mono text-sm break-all text-g-blue-text underline underline-offset-4">
                    {r.url}
                  </a>
                </p>
              )}
              {r.meta?.verify && (
                <p className="mt-1 text-sm text-g-green-text">✓ Link checked: a pull request{r.meta.verify.checks.rightRepo ? " on the right repo" : ""}</p>
              )}
              {r.text && <p className="mt-2 rounded-lg border-2 border-ink/20 bg-off-white p-3 text-sm whitespace-pre-line">{r.text}</p>}
              {r.reviewNote && <p className="mt-2 text-sm">Last note: “{r.reviewNote}”</p>}
              <ActionForm action={reviewAction.bind(null, event.id, r.id)} submit="Send decision" className="mt-3 border-t-2 border-dashed border-ink/20 pt-3">
                <div className="grid gap-3 sm:grid-cols-[12rem_8rem_1fr]">
                  <div>
                    <label htmlFor={`dec-${r.id}`} className={label}>Decision</label>
                    <select id={`dec-${r.id}`} name="decision" defaultValue="accept" className={field}>
                      <option value="accept">Accept</option>
                      <option value="changes">Ask for changes</option>
                      <option value="reject">Reject</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`aw-${r.id}`} className={label}>Points</label>
                    <input id={`aw-${r.id}`} name="awarded" type="number" min={0} max={10000} defaultValue={r.awarded ?? r.taskPoints} className={field} />
                  </div>
                  <div>
                    <label htmlFor={`note-${r.id}`} className={label}>Note to them</label>
                    <input id={`note-${r.id}`} name="note" maxLength={500} placeholder="Great investigation!" className={field} />
                  </div>
                </div>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
