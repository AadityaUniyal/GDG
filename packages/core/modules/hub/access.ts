import "server-only";
import { and, eq } from "drizzle-orm";
import { eventStaff, registrations } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import type { Role } from "@gdg/core/db/schema";
import { can } from "@gdg/core/lib/auth/permissions";

/**
 * Who may open an event's hub. Confirmed registrants and event staff get in; chapter leads who manage events
 * reach every hub. Everyone else is sent to the public event page.
 */
export type HubAccess =
  | { kind: "staff"; role: "organiser" | "mentor" | "lead"; registrationId: string | null }
  | { kind: "participant"; registrationId: string }
  | { kind: "none"; reason: "not_registered" | "waitlisted" | "cancelled" };

export async function getHubAccess(db: DbOrTx, eventId: string, userId: string, roles: Role[]): Promise<HubAccess> {
  const [[staff], [reg]] = await Promise.all([
    db
      .select({ role: eventStaff.role })
      .from(eventStaff)
      .where(and(eq(eventStaff.eventId, eventId), eq(eventStaff.userId, userId)))
      .limit(1),
    db
      .select({ id: registrations.id, status: registrations.status })
      .from(registrations)
      .where(and(eq(registrations.eventId, eventId), eq(registrations.userId, userId)))
      .limit(1),
  ]);
  const confirmed = reg?.status === "confirmed" ? reg.id : null;
  if (staff) return { kind: "staff", role: staff.role, registrationId: confirmed };
  if (can(roles, "events:manage")) return { kind: "staff", role: "lead", registrationId: confirmed };
  if (confirmed) return { kind: "participant", registrationId: confirmed };
  if (reg?.status === "waitlisted") return { kind: "none", reason: "waitlisted" };
  if (reg?.status === "cancelled") return { kind: "none", reason: "cancelled" };
  return { kind: "none", reason: "not_registered" };
}

/** Organisers and leads edit the hub; mentors review and give points. */
export const canEditHub = (a: HubAccess) => a.kind === "staff" && a.role !== "mentor";
