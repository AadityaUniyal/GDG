import { db } from "@gdg/core/lib/db";
import { listEventNews, postNewsAction, removeNewsAction } from "@gdg/core/modules/hub";
import { shortWhen } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, label, panel, toggle } from "../styles";
import type { HubEvent } from "../manager";

const TONE_BG: Record<string, string> = { info: "bg-g-blue-pastel", celebrate: "bg-g-yellow-pastel", reminder: "bg-g-green-pastel", urgent: "bg-g-red-pastel" };

export async function NewsSection({ event, enabled }: { event: HubEvent; enabled: boolean }) {
  const news = await listEventNews(db, event.id);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Announcements</h2>
        <p className="mt-1 text-ink-muted">Shown on the hub&apos;s Home, newest first; pinned ones stay on top. Only this event&apos;s participants see them.</p>
        {!enabled && <p className="mt-3 rounded-xl border-2 border-ink bg-g-yellow-pastel p-3 text-sm">Announcements are switched off for this event (Details page).</p>}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        {news.length === 0 ? (
          <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">Nothing posted yet.</p>
        ) : (
          <ul className="space-y-3">
            {news.map((n) => (
              <li key={n.id} className={`${panel} ${TONE_BG[n.tone] ?? ""}`}>
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs uppercase">
                      {n.tone}
                      {n.pinned ? " · pinned" : ""} · {n.publishedAt ? shortWhen(n.publishedAt, event.timezone) : "draft"}
                    </p>
                    <p className="font-medium">{n.title}</p>
                    {n.body && <p className="mt-1 text-sm whitespace-pre-line">{n.body}</p>}
                  </div>
                  <ActionButton action={removeNewsAction.bind(null, event.id, n.id)} confirm={`Delete "${n.title}"?`} tone="danger">
                    Delete
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={postNewsAction.bind(null, event.id)} submit="Post" className={panel} variant="pop">
          <h3 className="font-medium">New announcement</h3>
          <div>
            <label htmlFor="n-title" className={label}>Title</label>
            <input id="n-title" name="title" required maxLength={120} className={field} />
          </div>
          <div>
            <label htmlFor="n-body" className={label}>Message</label>
            <textarea id="n-body" name="body" rows={4} maxLength={2000} className={field} />
          </div>
          <div>
            <label htmlFor="n-tone" className={label}>Tone</label>
            <select id="n-tone" name="tone" className={field} defaultValue="info">
              <option value="info">Info</option>
              <option value="reminder">Reminder</option>
              <option value="celebrate">Celebrate</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <label className={toggle}>
            <input type="checkbox" name="pinned" className="mt-0.5 size-5 shrink-0 accent-ink" />
            <span>Pin to the top</span>
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
