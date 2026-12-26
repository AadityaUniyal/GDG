import { resolveFeatures, resolveTheme } from "@gdg/core/db/schema/event-settings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { looksLikeId } from "@/lib/ids";
import { Suspense } from "react";
import { EventForm, type EventFormValues } from "@/components/admin/event-form";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { StaffGate } from "@/components/admin/staff-gate";
import { StatCard } from "@/components/admin/status-badge";
import { StatusActions } from "@/components/admin/status-actions";
import { can } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { toZonedInput } from "@gdg/core/lib/time";
import { allowedTransitions, getAdminEvent, publishChecklist, publishReminders, transitionEventAction, updateEventAction } from "@gdg/core/modules/events";
import { registrationCounts } from "@gdg/core/modules/registrations";

export const metadata: Metadata = { title: "Edit event" };

export default function EditEventPage(props: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading event…</p>}>
      <Workspace params={props.params} />
    </Suspense>
  );
}

async function Workspace({ params }: Pick<PageProps<"/admin/events/[id]">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="admin:access" next={`/admin/events/${id}`}>
      {async (viewer) => {
        if (!looksLikeId(id)) notFound();
        const [event, counts] = await Promise.all([getAdminEvent(db, id), registrationCounts(db, id)]);
        if (!event) notFound();
        const canManage = can(viewer.roles, "events:manage");
        const tz = event.timezone;
        const defaults: EventFormValues = {
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bodyMd: event.bodyMd,
          kind: event.kind,
          startsAt: toZonedInput(event.startsAt, tz),
          endsAt: toZonedInput(event.endsAt, tz),
          venue: event.venue ?? "",
          isOnline: event.isOnline,
          meetingUrl: event.meetingUrl ?? "",
          externalUrl: event.externalUrl ?? "",
          interestFormUrl: event.interestFormUrl ?? "",
          communityUrl: event.communityUrl ?? "",
          capacity: event.capacity?.toString() ?? "",
          waitlistEnabled: event.waitlistEnabled,
          registrationOpensAt: toZonedInput(event.registrationOpensAt, tz),
          registrationClosesAt: toZonedInput(event.registrationClosesAt, tz),
          level: event.level ?? "",
          topics: event.topics.join(", "),
          prepMd: event.prepMd,
          theme: resolveTheme(event.theme),
          features: resolveFeatures(event.features),
        };
        const checklist = event.status === "draft" ? publishChecklist(event, new Date()) : [];
        const reminders = event.status === "cancelled" ? [] : publishReminders(event, new Date());

        return (
          <>
            <EventWorkspaceHeader event={event} active="details" roles={viewer.roles} />

            <section aria-label="Numbers" className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              <StatCard label="Confirmed" value={event.capacity ? `${counts.confirmed} / ${event.capacity}` : counts.confirmed} tone="bg-g-green-pastel" />
              <StatCard label="Waitlisted" value={counts.waitlisted} tone="bg-g-yellow-pastel" />
              <StatCard label="Checked in" value={counts.checkedIn} tone="bg-g-blue-pastel" />
              <StatCard label="Cancelled" value={counts.cancelled} />
            </section>

            {canManage && (
              <section aria-labelledby="status-h" className="console-card mt-8 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
                <h2 id="status-h" className="text-xl font-medium">Status</h2>
                {checklist.length > 0 && (
                  <div className="mt-3 rounded-xl bg-g-yellow-pastel p-4">
                    <p className="font-medium">Before publishing:</p>
                    <ul className="mt-1 list-disc pl-6">
                      {checklist.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                  </div>
                )}
                {reminders.length > 0 && (
                  <div className="mt-3 rounded-xl bg-g-blue-pastel p-4">
                    <p className="font-medium">Still to do (doesn&apos;t block publishing):</p>
                    <ul className="mt-1 list-disc pl-6">
                      {reminders.map((r) => <li key={r}>{r}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-4">
                  <StatusActions transitions={allowedTransitions(event.status)} run={transitionEventAction.bind(null, event.id)} />
                </div>
              </section>
            )}

            <section aria-labelledby="details-h" className="mt-8">
              <h2 id="details-h" className="sr-only">Details</h2>
              {canManage ? (
                <EventForm
                  action={updateEventAction.bind(null, event.id)}
                  defaults={defaults}
                  submitLabel="Save changes"
                  slugLocked={Boolean(event.publishedAt) && event.status !== "draft"}
                />
              ) : (
                <p className="text-ink-muted">You can view this event. Editing needs the core, lead or admin role.</p>
              )}
            </section>
          </>
        );
      }}
    </StaffGate>
  );
}
