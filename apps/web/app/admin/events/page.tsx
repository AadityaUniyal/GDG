import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { StaffGate } from "@/components/admin/staff-gate";
import { EventStatusBadge } from "@/components/admin/status-badge";
import { formatEventDate } from "@gdg/core/lib/format";
import { ButtonLink } from "@gdg/ui/ui/button";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { can } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { listAdminEvents } from "@gdg/core/modules/events";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Events" };

export default function AdminEventsPage() {
  return (
    <Suspense fallback={<p aria-busy="true">Loading events…</p>}>
      <EventsTable />
    </Suspense>
  );
}

async function EventsTable() {
  await connection();
  return (
    <StaffGate permission="admin:access" next="/admin/events">
      {async (viewer) => {
        const events = await listAdminEvents(db);
        return (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-4xl font-medium">Events</h1>
              {can(viewer.roles, "events:manage") && <ButtonLink href="/admin/events/new" variant="pop">+ New event</ButtonLink>}
            </div>
            <div className="mt-6 console-card overflow-x-auto rounded-[var(--radius-tile)] border-2 border-ink bg-white">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-off-white font-mono text-xs uppercase">
                  <tr>
                    <th scope="col" className="p-3">Event</th>
                    <th scope="col" className="p-3">When (IST)</th>
                    <th scope="col" className="p-3">Status</th>
                    <th scope="col" className="p-3 text-right">Confirmed</th>
                    <th scope="col" className="p-3 text-right">Waitlist</th>
                    <th scope="col" className="p-3 text-right">Checked in</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id} className="border-t-2 border-off-white align-top">
                      <td className="p-3">
                        <Link href={`/admin/events/${e.id}`} className="text-base font-medium hover:underline">
                          {e.title}
                        </Link>
                        <div className="mt-1"><KindChip kind={e.kind} /></div>
                      </td>
                      <td className="p-3 font-mono text-xs">{formatEventDate(e.startsAt, e.endsAt)}</td>
                      <td className="p-3"><EventStatusBadge status={e.status} /></td>
                      <td className="p-3 text-right tabular-nums">
                        {e.confirmedCount}
                        {e.capacity ? ` / ${e.capacity}` : ""}
                      </td>
                      <td className="p-3 text-right tabular-nums">{e.waitlisted}</td>
                      <td className="p-3 text-right tabular-nums">{e.checkedIn}</td>
                    </tr>
                  ))}
                  {events.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState compact title="No events yet">Create the first one with New event.</EmptyState>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        );
      }}
    </StaffGate>
  );
}
