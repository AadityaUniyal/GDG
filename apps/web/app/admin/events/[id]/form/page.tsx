import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { FormBuilder } from "@/components/admin/form-builder";
import { StaffGate } from "@/components/admin/staff-gate";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent, saveFormAction } from "@gdg/core/modules/events";
import { registrationCounts } from "@gdg/core/modules/registrations";

export const metadata: Metadata = { title: "Registration form" };

export default function FormPage(props: PageProps<"/admin/events/[id]/form">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading form…</p>}>
      <Builder params={props.params} />
    </Suspense>
  );
}

async function Builder({ params }: Pick<PageProps<"/admin/events/[id]/form">, "params">) {
  const { id } = await params;
  return (
    <StaffGate permission="events:manage" next={`/admin/events/${id}/form`}>
      {async (viewer) => {
        const event = await getAdminEvent(db, id);
        if (!event) notFound();
        const counts = await registrationCounts(db, id);
        return (
          <>
            <EventWorkspaceHeader event={event} active="form" roles={viewer.roles} />
            <div className="mt-6">
              <FormBuilder
                initial={event.registrationForm}
                save={saveFormAction.bind(null, event.id)}
                registrations={counts.confirmed + counts.waitlisted}
              />
            </div>
          </>
        );
      }}
    </StaffGate>
  );
}
