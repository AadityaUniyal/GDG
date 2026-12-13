import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
      {async () => {
        const event = await getAdminEvent(db, id);
        if (!event) notFound();
        const counts = await registrationCounts(db, id);
        return (
          <>
            <EventWorkspaceHeader event={event} active="checkin" />
            <div className="mt-6">
              <Scanner
                eventTitle={event.title}
                initialCheckedIn={counts.checkedIn}
                confirmed={counts.confirmed}
                scan={scanTicketAction.bind(null, event.id)}
                manual={manualCheckInAction.bind(null, event.id)}
                search={searchCheckInAction.bind(null, event.id)}
                undo={undoCheckInAction}
              />
            </div>
          </>
        );
      }}
    </StaffGate>
  );
}
