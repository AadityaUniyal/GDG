import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { looksLikeId } from "@/lib/ids";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { StaffGate } from "@/components/admin/staff-gate";
import { BarList, ChartCard, DataTable, Kpi } from "@/components/console/charts";
import { db } from "@gdg/core/lib/db";
import { eventReport, FEEDBACK_WINDOW_DAYS } from "@gdg/core/modules/engagement";
import { getAdminEvent } from "@gdg/core/modules/events";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Event report" };

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((100 * part) / whole)}%` : "–");
const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function ReportPage(props: PageProps<"/admin/events/[id]/report">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading report…</p>}>
      <Report params={props.params} />
    </Suspense>
  );
}

async function Report({ params }: Pick<PageProps<"/admin/events/[id]/report">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="analytics:read" next={`/admin/events/${id}/report`}>
      {async (viewer) => {
        if (!looksLikeId(id)) notFound();
        const [event, r] = await Promise.all([getAdminEvent(db, id), eventReport(db, id)]);
        if (!event) notFound();
        const f = r.feedback;
        const ended = event.endsAt < new Date();

        return (
          <>
            <EventWorkspaceHeader event={event} active="report" roles={viewer.roles} />
            {!ended && (
              <p className="mt-6 rounded-xl bg-g-blue-pastel p-4">
                The event hasn&apos;t ended yet, so these numbers are still moving. Feedback opens to checked-in members when it ends
                and stays open for {FEEDBACK_WINDOW_DAYS} days.
              </p>
            )}

            <section aria-label="Attendance" className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi label="Registered" value={r.registered} hint={`${r.waitlisted} waitlisted · ${r.cancelled} cancelled`} role="learn" />
              <Kpi label="Checked in" value={r.checkedIn} hint={`of ${r.confirmed} confirmed`} role="build" />
              <Kpi label="Show-up rate" value={r.showUpRate === null ? "–" : `${r.showUpRate}%`} hint="checked in ÷ confirmed" role="live" />
              <Kpi label="First-timers" value={r.firstTimers} hint={`${pct(r.firstTimers, r.checkedIn)} of those who came`} role="celebrate" />
            </section>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ChartCard
                title={f.responses ? `Rated ${f.average} out of 5` : "Feedback"}
                subtitle={f.responses ? `${f.responses} ${f.responses === 1 ? "answer" : "answers"} from ${r.checkedIn} ${r.checkedIn === 1 ? "person" : "people"} who came (${pct(f.responses, r.checkedIn)})` : undefined}
                table={
                  f.responses ? <DataTable head={["Rating", "Answers"]} rows={f.distribution.map((n, i) => [`${i + 1}`, n]).reverse()} /> : undefined
                }
              >
                {f.responses ? (
                  <>
                    <BarList
                      label="Answers by rating"
                      data={f.distribution.map((n, i) => ({ key: String(i + 1), label: `${i + 1} out of 5`, value: n })).reverse()}
                    />
                    <p className="mt-4 text-sm">
                      <strong className="font-medium">{pct(f.wouldReturn, f.responses)}</strong> would come to the next one.
                    </p>
                  </>
                ) : (
                  <EmptyState title="No feedback yet" compact>
                    {ended ? "Checked-in members see a prompt in GDG Pass. Mention it at the end of the session." : "It opens when the event ends."}
                  </EmptyState>
                )}
              </ChartCard>

              <ChartCard title="Where registrations came from" subtitle="From the ?source= on the link people used" table={<DataTable head={["Source", "Registrations"]} rows={r.sources.map((s) => [s.source, s.n])} />}>
                <BarList label="Registrations by source" data={r.sources.map((s) => ({ key: s.source, label: s.source, value: s.n }))} />
              </ChartCard>
            </div>

            <section aria-labelledby="comments-h" className="mt-6 console-card rounded-2xl border border-ink/10 bg-white p-5">
              <h2 id="comments-h" className="font-medium">
                Comments <span className="text-ink-muted">({f.comments.length})</span>
              </h2>
              {f.comments.length === 0 ? (
                <p className="mt-2 text-sm text-ink-muted">No written comments yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-ink/10">
                  {f.comments.map((c, i) => (
                    <li key={i} className="flex gap-3 py-3">
                      <span className="mt-0.5 shrink-0 rounded-full border-2 border-ink px-2 font-mono text-xs" title={`Rated ${c.rating} out of 5`}>
                        {c.rating}/5
                      </span>
                      <p className="min-w-0 flex-1 whitespace-pre-line">{c.comment}</p>
                      <span className="shrink-0 font-mono text-xs text-ink-muted">{DATE.format(c.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-ink-muted">Comments are anonymous here and are never shown publicly.</p>
            </section>
          </>
        );
      }}
    </StaffGate>
  );
}
