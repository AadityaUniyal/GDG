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
      <ol aria-label="How an event goes live" className="mt-4 flex flex-wrap gap-2 text-sm font-medium">
        {[
          ["Create the draft", "bg-g-blue-pastel"],
          ["Publish: it gets its own page on the site", "bg-g-yellow-pastel"],
          ["Open registration: members sign up in GDG Pass", "bg-g-green-pastel"],
        ].map(([label, bg], i) => (
          <li key={label} className={`inline-flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-1 ${bg}`}>
            <span aria-hidden="true" className="grid size-5 place-items-center rounded-full border-2 border-ink bg-white text-[0.65rem] font-bold">{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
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
