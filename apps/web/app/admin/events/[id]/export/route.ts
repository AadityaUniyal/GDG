import { audit } from "@gdg/core/lib/audit";
import { ForbiddenError, requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent } from "@gdg/core/modules/events";
import { listEventRegistrations, toCsv, type RegistrationFilter } from "@gdg/core/modules/registrations";

const STATUSES = ["all", "confirmed", "waitlisted", "checked_in", "cancelled"] as const;

/**
 * CSV export of registrations. Every export is written to the audit log (who, when, how many),
 * because a leaked attendee sheet is the most likely privacy incident (DESIGN.md §24).
 */
export async function GET(request: Request, ctx: RouteContext<"/admin/events/[id]/export">) {
  let viewer;
  try {
    viewer = await requirePermission("registrations:export");
  } catch (err) {
    if (err instanceof ForbiddenError) return new Response("Forbidden", { status: 403 });
    throw err; // redirect to /login
  }

  const { id } = await ctx.params;
  const event = await getAdminEvent(db, id);
  if (!event) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const s = url.searchParams.get("status") ?? "all";
  const status = (STATUSES as readonly string[]).includes(s) ? (s as RegistrationFilter["status"]) : "all";
  const q = (url.searchParams.get("q") ?? "").slice(0, 100);
  const rows = await listEventRegistrations(db, id, { status, q }, 50_000);

  const ist = (d: Date | null) =>
    d ? new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(d) : "";
  const questions = event.registrationForm;
  const csv = toCsv([
    ["name", "email", "status", "registered_at_ist", "checked_in_at_ist", "ticket_code", "source", "interest_form_confirmed_ist", ...questions.map((q) => q.label)],
    ...rows.map((r) => [
      r.name,
      r.email,
      r.status,
      ist(r.createdAt),
      ist(r.checkedInAt),
      r.ticketCode,
      r.source,
      ist(r.formDoneAt),
      ...questions.map((q) => {
        const v = r.answers[q.id];
        return v === true ? "yes" : v === false ? "no" : (v ?? "");
      }),
    ]),
  ]);

  await audit(db, {
    actorId: viewer.user.id,
    action: "registration.export",
    entity: "event",
    entityId: id,
    after: { rows: rows.length, status, q: q || undefined },
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: request.headers.get("user-agent"),
  });

  const filename = `${event.slug}-${status}-${new Date().toISOString().slice(0, 10)}.csv`;
  // BOM so Excel opens UTF-8 names (Hindi, accents) correctly.
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
