/** Staff-only event reads (drafts included). Never cached: admins must see the latest state. */
import { desc, eq, sql } from "drizzle-orm";
import { auditLog, events, registrations, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

export async function listAdminEvents(db: DbOrTx) {
  return db
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      kind: events.kind,
      status: events.status,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      capacity: events.capacity,
      confirmedCount: events.confirmedCount,
      // Raw, fully qualified SQL: Drizzle drops table names from ${col} inside sql``, which
      // breaks correlated subqueries (see modules/events/queries.ts getSeatInfo).
      waitlisted: sql<number>`(select count(*)::int from "registrations" r
        where r."event_id" = "events"."id" and r."status" = 'waitlisted')`,
      checkedIn: sql<number>`(select count(*)::int from "registrations" r
        where r."event_id" = "events"."id" and r."checked_in_at" is not null)`,
    })
    .from(events)
    .orderBy(desc(events.startsAt));
}

export async function getAdminEvent(db: DbOrTx, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return row ?? null;
}

export async function getAdminOverview(db: DbOrTx, now: Date) {
  const [row] = await db
    .select({
      upcoming: sql<number>`(select count(*)::int from ${events} where ${events.endsAt} >= ${now} and ${events.status} not in ('draft','cancelled'))`,
      drafts: sql<number>`(select count(*)::int from ${events} where ${events.status} = 'draft')`,
      members: sql<number>`(select count(*)::int from ${users} where ${users.deletedAt} is null)`,
      registrations30d: sql<number>`(select count(*)::int from ${registrations} where ${registrations.createdAt} >= ${new Date(now.getTime() - 30 * 86_400_000)})`,
      checkIns: sql<number>`(select count(*)::int from ${registrations} where ${registrations.checkedInAt} is not null)`,
      attendanceRate: sql<number | null>`(select round(100.0 * count(*) filter (where r."checked_in_at" is not null)
        / nullif(count(*), 0))::int from "registrations" r join "events" e on e."id" = r."event_id"
        where r."status" = 'confirmed' and e."status" <> 'cancelled' and e."ends_at" < ${now})`,
    })
    .from(sql`(select 1) as one`);
  return row;
}

export async function listAuditLog(db: DbOrTx, opts: { limit?: number; entity?: string; entityId?: string } = {}) {
  const q = db
    .select({
      id: auditLog.id,
      at: auditLog.at,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      before: auditLog.before,
      after: auditLog.after,
      actorName: users.name,
      actorEmail: users.email,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId));
  const filtered = opts.entityId ? q.where(eq(auditLog.entityId, opts.entityId)) : q;
  return filtered.orderBy(desc(auditLog.id)).limit(opts.limit ?? 200);
}
