import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { StaffGate } from "@/components/admin/staff-gate";
import { HubManager } from "@/components/hub-admin/manager";
import { resolveFeatures } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent } from "@gdg/core/modules/events";
import { hubTeamHref } from "@/lib/event-href";

export const metadata: Metadata = { title: "Event hub" };

export default function HubAdminPage(props: PageProps<"/admin/events/[id]/hub">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading…</p>}>
      <HubAdmin params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function HubAdmin({ params, searchParams }: Pick<PageProps<"/admin/events/[id]/hub">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const section = typeof sp.s === "string" ? sp.s : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  return (
    <StaffGate permission="events:manage" next={`/admin/events/${id}/hub`}>
      {async (viewer) => {
        const event = await getAdminEvent(db, id);
        if (!event) notFound();
        const hubOn = resolveFeatures(event.features).hub;
        return (
          <>
            <EventWorkspaceHeader event={event} active="hub" roles={viewer.roles} />
            <div className="mt-4 mb-6 flex flex-wrap items-center gap-3">
              <p className="flex-1 text-ink-muted">
                The participant space for this event. Everything here shows at <span className="font-mono">/e/{event.slug}</span>.
              </p>
              {hubOn && event.status !== "draft" && (
                <>
                  <a href={`/e/${event.slug}`} className="rounded-full border-2 border-ink bg-white px-4 py-1.5 font-medium hover:bg-off-white">
                    See it as participants do ↗
                  </a>
                  <a href={hubTeamHref(event.slug)} className="rounded-full border-2 border-ink bg-g-green-pastel px-4 py-1.5 font-medium hover:bg-g-green">
                    Open as team ↗
                  </a>
                </>
              )}
            </div>
            <HubManager eventId={event.id} section={section} status={status} basePath={`/admin/events/${event.id}/hub`} canEdit />
          </>
        );
      }}
    </StaffGate>
  );
}
