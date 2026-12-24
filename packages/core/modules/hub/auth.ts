import "server-only";
import { and, eq } from "drizzle-orm";
import { eventStaff, events } from "@gdg/core/db/schema";
import { ForbiddenError, getUserRoles } from "@gdg/core/lib/auth/rbac";
import { can } from "@gdg/core/lib/auth/permissions";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { UserFacingError } from "@gdg/core/lib/errors";

/**
 * What a hub staff member may do. "edit": organisers and chapter leads (banners, sessions, projects, tasks, news,
 * staff). "review": also mentors (review submissions and give points).
 */
export type HubNeed = "edit" | "review";

/**
 * For server actions: the signed-in user may manage this event's hub, else ForbiddenError. Chapter roles that manage
 * events reach every hub; event staff reach only their own event. Returns the event's slug for revalidation.
 */
export async function requireHubStaff(eventId: string, need: HubNeed) {
  const user = await requireUser();
  const [roles, [event], [staff]] = await Promise.all([
    getUserRoles(user.id),
    db.select({ id: events.id, slug: events.slug }).from(events).where(eq(events.id, eventId)).limit(1),
    db
      .select({ role: eventStaff.role })
      .from(eventStaff)
      .where(and(eq(eventStaff.eventId, eventId), eq(eventStaff.userId, user.id)))
      .limit(1),
  ]);
  if (!event) throw new UserFacingError("That event no longer exists.");
  const lead = can(roles, "events:manage");
  const allowed = lead || staff?.role === "organiser" || (need === "review" && staff?.role === "mentor");
  if (!allowed) throw new ForbiddenError("events:manage");
  return { user, slug: event.slug, role: lead ? ("lead" as const) : staff!.role };
}
