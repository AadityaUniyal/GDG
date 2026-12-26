import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { looksLikeId } from "@/lib/ids";
import { Suspense } from "react";
import { EventWorkspaceHeader } from "@/components/admin/event-tabs";
import { RowCancel } from "@/components/admin/row-cancel";
import { StaffGate } from "@/components/admin/staff-gate";
import { cn } from "@gdg/ui/ui/cn";
import { can } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent } from "@gdg/core/modules/events";
import { adminCancelAction, listEventRegistrations, registrationCounts, type RegistrationFilter } from "@gdg/core/modules/registrations";

export const metadata: Metadata = { title: "Registrations" };

const FILTERS = [
  { value: "all", label: "All" },
  { value: "confirmed", label: "Confirmed" },
  { value: "waitlisted", label: "Waitlisted" },
  { value: "checked_in", label: "Checked in" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const dt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

export default function RegistrationsPage(props: PageProps<"/admin/events/[id]/registrations">) {
  return (
    <Suspense fallback={<p aria-busy="true">Loading registrations…</p>}>
      <Table params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Table({ params, searchParams }: Pick<PageProps<"/admin/events/[id]/registrations">, "params" | "searchParams">) {
  const { id } = await params;
  const sp = await searchParams;
  const statusParam = typeof sp.status === "string" ? sp.status : "all";
  const status = (FILTERS.some((f) => f.value === statusParam) ? statusParam : "all") as RegistrationFilter["status"];
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";

  return (
    <StaffGate permission="registrations:read" next={`/admin/events/${id}/registrations`}>
      {async (viewer) => {
        if (!looksLikeId(id)) notFound();
        const [event, rows, counts] = await Promise.all([
          getAdminEvent(db, id),
          listEventRegistrations(db, id, { status, q }),
          registrationCounts(db, id),
        ]);
        if (!event) notFound();
        const canExport = can(viewer.roles, "registrations:export");
        const canManage = can(viewer.roles, "registrations:manage");
        const countFor: Record<string, number> = {
          all: counts.confirmed + counts.waitlisted + counts.cancelled,
          confirmed: counts.confirmed,
          waitlisted: counts.waitlisted,
          checked_in: counts.checkedIn,
          cancelled: counts.cancelled,
        };
        const exportHref = `/admin/events/${id}/export?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

        return (
          <>
            <EventWorkspaceHeader event={event} active="registrations" roles={viewer.roles} />

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {FILTERS.map((f) => (
                <Link
                  key={f.value}
                  href={`?status=${f.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                  aria-current={status === f.value ? "page" : undefined}
                  className={cn(
                    "rounded-full border-2 border-ink px-4 py-1.5 text-sm font-medium",
                    status === f.value ? "bg-ink text-white" : "bg-white hover:bg-off-white",
                  )}
                >
                  {f.label} <span className="tabular-nums">({countFor[f.value]})</span>
                </Link>
              ))}
              <form className="ml-auto flex gap-2" role="search">
                <input type="hidden" name="status" value={status} />
                <label htmlFor="q" className="sr-only">Search by name, email or ticket</label>
                <input id="q" name="q" defaultValue={q} placeholder="Search name, email, ticket…" className="min-h-11 w-64 rounded-full border-2 border-ink px-4" />
                <button className="min-h-11 rounded-full border-2 border-ink bg-white px-4 font-medium">Search</button>
              </form>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-ink-muted">
                Showing {rows.length}
                {rows.length === 500 ? " (first 500; narrow the filter or export)" : ""}
              </p>
              {canExport ? (
                <a href={exportHref} className="rounded-full border-2 border-ink bg-white px-4 py-2 font-medium" download>
                  ⬇ Export CSV
                </a>
              ) : (
                <span className="text-ink-muted">CSV export needs the lead, faculty or admin role.</span>
              )}
            </div>

            <div className="mt-3 console-card overflow-x-auto rounded-[var(--radius-tile)] border-2 border-ink bg-white">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-off-white font-mono text-xs uppercase">
                  <tr>
                    <th scope="col" className="p-3">#</th>
                    <th scope="col" className="p-3">Name</th>
                    <th scope="col" className="p-3">Status</th>
                    {event.registrationForm.map((qq) => (
                      <th key={qq.id} scope="col" className="max-w-40 p-3">{qq.label}</th>
                    ))}
                    {event.interestFormUrl && <th scope="col" className="p-3">Interest form</th>}
                    <th scope="col" className="p-3">Registered</th>
                    <th scope="col" className="p-3">Checked in</th>
                    {canManage && <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} className="border-t-2 border-off-white align-top">
                      <td className="p-3 tabular-nums text-ink-muted">{i + 1}</td>
                      <td className="p-3">
                        <div className="font-medium">{r.name}</div>
                        <div className="text-xs text-ink-muted">{r.email}</div>
                      </td>
                      <td className="p-3 capitalize">{r.status}</td>
                      {event.registrationForm.map((qq) => {
                        const v = r.answers[qq.id];
                        return (
                          <td key={qq.id} className="max-w-40 truncate p-3" title={typeof v === "string" ? v : undefined}>
                            {v === true ? "Yes" : v === false || v === undefined ? "" : v}
                          </td>
                        );
                      })}
                      {event.interestFormUrl && (
                        <td className="p-3 whitespace-nowrap">{r.formDoneAt ? "✓ Filled" : <span className="text-ink-muted">Not asked</span>}</td>
                      )}
                      <td className="p-3 whitespace-nowrap">{dt.format(r.createdAt)}</td>
                      <td className="p-3 whitespace-nowrap">{r.checkedInAt ? dt.format(r.checkedInAt) : "—"}</td>
                      {canManage && (
                        <td className="p-3">
                          {r.status !== "cancelled" && !r.checkedInAt && (
                            <RowCancel name={r.name} cancel={adminCancelAction.bind(null, event.id, r.id)} />
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6 + event.registrationForm.length} className="p-6 text-center text-ink-muted">Nobody matches.</td>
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
