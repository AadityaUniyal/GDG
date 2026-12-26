import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { looksLikeId } from "@/lib/ids";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { Scanner } from "@/components/admin/scanner";
import { StaffGate } from "@/components/admin/staff-gate";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent } from "@gdg/core/modules/events";
import {
  manualCheckInAction,
  registrationCounts,
  scanTicketAction,
  searchCheckInAction,
  undoCheckInAction,
} from "@gdg/core/modules/registrations";

export const metadata: Metadata = { title: "Check-in" };

// Camera access is allowed only under /admin/checkin by the Permissions-Policy header (next.config.ts).
export default function CheckInPage(props: PageProps<"/admin/checkin/[id]">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading scanner…</p>}>
      <Desk params={props.params} />
    </Suspense>
  );
}

async function Desk({ params }: Pick<PageProps<"/admin/checkin/[id]">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="checkin" next={`/admin/checkin/${id}`}>
      {async (viewer) => {
        if (!looksLikeId(id)) notFound();
        const [event, counts] = await Promise.all([getAdminEvent(db, id), registrationCounts(db, id)]);
        if (!event) notFound();
        return (
          <>
            <EventWorkspaceHeader event={event} active="checkin" roles={viewer.roles} />
            <p className="mt-6 flex flex-wrap items-center gap-3 console-card rounded-2xl border border-ink/10 bg-white p-4 text-sm">
              <span className="flex-1">Scanning on a phone at the door? Door mode is full-screen, starts the camera by itself and keeps the screen awake.</span>
              <a href={`/admin/checkin/${event.id}/door`} className="min-h-11 rounded-xl bg-ink px-4 py-2.5 font-medium text-white">Open door mode</a>
            </p>
            <div className="mt-6">
              <Scanner
                eventTitle={event.title}
                initialCheckedIn={counts.checkedIn}
                confirmed={counts.confirmed}
                scan={scanTicketAction.bind(null, event.id)}
                manual={manualCheckInAction.bind(null, event.id)}
                search={searchCheckInAction.bind(null, event.id)}
                undo={undoCheckInAction.bind(null, event.id)}
              />
            </div>
          </>
        );
      }}
    </StaffGate>
  );
}
