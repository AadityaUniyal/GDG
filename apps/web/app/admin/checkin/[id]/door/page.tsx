import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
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

export const metadata: Metadata = { title: "Door mode" };

/** Full-screen phone scanner for volunteers at the door. Same actions and permission as the desk view. */
export default function DoorModePage(props: PageProps<"/admin/checkin/[id]/door">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-ink" aria-busy="true" />}>
      <Door params={props.params} />
    </Suspense>
  );
}

async function Door({ params }: Pick<PageProps<"/admin/checkin/[id]/door">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="checkin" next={`/admin/checkin/${id}/door`}>
      {async () => {
        const event = await getAdminEvent(db, id);
        if (!event) notFound();
        const counts = await registrationCounts(db, id);
        return (
          <Scanner
            door={{ exitHref: `/admin/checkin/${event.id}` }}
            eventTitle={event.title}
            initialCheckedIn={counts.checkedIn}
            confirmed={counts.confirmed}
            scan={scanTicketAction.bind(null, event.id)}
            manual={manualCheckInAction.bind(null, event.id)}
            search={searchCheckInAction.bind(null, event.id)}
            undo={undoCheckInAction.bind(null, event.id)}
          />
        );
      }}
    </StaffGate>
  );
}
