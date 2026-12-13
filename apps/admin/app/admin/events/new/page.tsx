import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventForm, emptyEventValues } from "@/components/admin/event-form";
import { StaffGate } from "@/components/admin/staff-gate";
import { createEventAction } from "@gdg/core/modules/events";

export const metadata: Metadata = { title: "New event" };

export default function NewEventPage() {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/admin/events" className="underline underline-offset-4">Events</Link> › New
      </nav>
      <h1 className="mt-2 text-4xl font-medium">New event</h1>
      <p className="mt-2 text-ink-muted">It starts as a draft. Nobody can see it until you publish it.</p>
      <div className="mt-8">
        <Suspense fallback={<p aria-busy="true">Loading…</p>}>
          <Gate />
        </Suspense>
      </div>
    </>
  );
}

async function Gate() {
  await connection();
  return (
    <StaffGate permission="events:manage" next="/admin/events/new">
      {() => <EventForm action={createEventAction} defaults={emptyEventValues} submitLabel="Create draft" />}
    </StaffGate>
  );
}
