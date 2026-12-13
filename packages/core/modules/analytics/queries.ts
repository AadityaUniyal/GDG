import { and, desc, eq, gte, isNull, lt, ne, sql } from "drizzle-orm";
import { botUsage, events, registrations, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { fillDays, fillWeeks } from "./series";

const DAY = 86_400_000;

/** Registrations created per week (Monday start, IST) for the last `weeks` weeks, gaps filled with 0. */
export async function registrationsByWeek(db: DbOrTx, now: Date, weeks = 12) {
  const since = new Date(now.getTime() - weeks * 7 * DAY);
  const rows = await db
    .select({
      week: sql<string>`to_char(date_trunc('week', ${registrations.createdAt} at time zone 'Asia/Kolkata'), 'YYYY-MM-DD')`,
      n: sql<number>`count(*)::int`,
    })
    .from(registrations)
    .where(gte(registrations.createdAt, since))
    .groupBy(sql`1`);
  return fillWeeks(rows.map((r) => ({ key: r.week, value: r.n })), now, weeks);
}

/** Registered → confirmed → checked in, for the most recent past events. */
export async function attendanceFunnel(db: DbOrTx, now: Date, limit = 8) {
  const rows = await db
    .select({
      id: events.id,
      title: events.title,
      kind: events.kind,
      startsAt: events.startsAt,
      registered: sql<number>`count(${registrations.id})::int`,
      confirmed: sql<number>`count(${registrations.id}) filter (where ${registrations.status} = 'confirmed')::int`,
      checkedIn: sql<number>`count(${registrations.checkedInAt})::int`,
    })
    .from(events)
    .leftJoin(registrations, eq(registrations.eventId, events.id))
    .where(and(lt(events.endsAt, now), ne(events.status, "cancelled"), ne(events.status, "draft")))
    .groupBy(events.id)
    .orderBy(desc(events.startsAt))
    .limit(limit);
  return rows.reverse();
}

/** Check-ins by event kind, all time. */
export async function checkInsByKind(db: DbOrTx) {
  return db
    .select({ kind: events.kind, n: sql<number>`count(*)::int` })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(sql`${registrations.checkedInAt} is not null`)
    .groupBy(events.kind)
    .orderBy(desc(sql`2`));
}

/** New sign-ups this period vs the previous one, for a trend chip. */
export async function memberGrowth(db: DbOrTx, now: Date, days = 30) {
  const start = new Date(now.getTime() - days * DAY);
  const prevStart = new Date(now.getTime() - 2 * days * DAY);
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      current: sql<number>`count(*) filter (where ${users.createdAt} >= ${start})::int`,
      previous: sql<number>`count(*) filter (where ${users.createdAt} >= ${prevStart} and ${users.createdAt} < ${start})::int`,
    })
    .from(users)
    .where(isNull(users.deletedAt));
  return row ?? { total: 0, current: 0, previous: 0 };
}

/** Byte's AI usage per day (IST) for the last `days` days, gaps filled. */
export async function buddyUsage(db: DbOrTx, now: Date, days = 14) {
  const rows = await db.select().from(botUsage).orderBy(desc(botUsage.day)).limit(days + 2);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return fillDays(now, days).map((day) => {
    const r = byDay.get(day);
    return { day, requests: r?.requests ?? 0, inputTokens: r?.inputTokens ?? 0, outputTokens: r?.outputTokens ?? 0 };
  });
}
