import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { AgendaManager } from "@/components/admin/agenda-manager";
import { ResourceManager } from "@/components/admin/resource-manager";
import { StaffGate } from "@/components/admin/staff-gate";
import { db } from "@gdg/core/lib/db";
import { addResourceAction, addSessionAction, listAgenda, listResources, removeResourceAction, removeSessionAction } from "@gdg/core/modules/engagement";
import { formatEventDate } from "@gdg/core/lib/format";
import { toZonedInput } from "@gdg/core/lib/time";
import { getAdminEvent } from "@gdg/core/modules/events";

export const metadata: Metadata = { title: "Event extras" };

export default function ExtrasPage(props: PageProps<"/admin/events/[id]/extras">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading…</p>}>
      <Extras params={props.params} />
    </Suspense>
  );
}

async function Extras({ params }: Pick<PageProps<"/admin/events/[id]/extras">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="events:manage" next={`/admin/events/${id}/extras`}>
      {async (viewer) => {
        const event = await getAdminEvent(db, id);
        if (!event) notFound();
        const [resources, agenda] = await Promise.all([listResources(db, id), listAgenda(db, id)]);
        return (
          <>
            <EventWorkspaceHeader event={event} active="extras" roles={viewer.roles} />
            <section aria-labelledby="resources-h" className="mt-6">
              <h2 id="resources-h" className="text-xl font-medium">Resources</h2>
              <p className="mt-1 mb-4 text-ink-muted">Slides, code and recordings. They show on the public event page as soon as you add them.</p>
              <ResourceManager
                resources={resources}
                add={addResourceAction.bind(null, event.id)}
                remove={removeResourceAction.bind(null, event.id)}
              />
            </section>
            <section aria-labelledby="agenda-h" className="mt-10">
              <h2 id="agenda-h" className="text-xl font-medium">Agenda &amp; speakers</h2>
              <p className="mt-1 mb-4 text-ink-muted">Sessions show on the public event page in time order. Times are in {event.timezone}.</p>
              <AgendaManager
                sessions={agenda.map((s) => ({
                  id: s.id,
                  title: s.title,
                  room: s.room,
                  when: formatEventDate(s.startsAt, s.endsAt, event.timezone),
                  speakers: s.speakers.map((sp) => [sp.name, sp.org].filter(Boolean).join(", ")).join(" · "),
                }))}
                eventStart={toZonedInput(event.startsAt, event.timezone)}
                eventEnd={toZonedInput(event.endsAt, event.timezone)}
                add={addSessionAction.bind(null, event.id, event.timezone)}
                remove={removeSessionAction.bind(null, event.id)}
              />
            </section>
          </>
        );
      }}
    </StaffGate>
  );
}
