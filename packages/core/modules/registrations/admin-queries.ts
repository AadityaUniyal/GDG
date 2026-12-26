/** Staff-only reads over registrations. Callers must check `registrations:read` first. */
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { registrations, users } from "@gdg/core/db/schema";
import type { RegistrationStatus } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

export type RegistrationFilter = {
  status?: RegistrationStatus | "checked_in" | "all";
  q?: string;
};

function filterWhere(eventId: string, f: RegistrationFilter): SQL | undefined {
  const parts: (SQL | undefined)[] = [eq(registrations.eventId, eventId)];
  if (f.status === "checked_in") parts.push(isNotNull(registrations.checkedInAt));
  else if (f.status && f.status !== "all") parts.push(eq(registrations.status, f.status));
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    parts.push(or(ilike(users.name, like), ilike(users.email, like), ilike(registrations.ticketCode, like)));
  }
  return and(...parts);
}

export async function listEventRegistrations(db: DbOrTx, eventId: string, f: RegistrationFilter = {}, limit = 500) {
  return db
    .select({
      id: registrations.id,
      status: registrations.status,
      name: users.name,
      email: users.email,
      answers: registrations.answers,
      ticketCode: registrations.ticketCode,
      checkedInAt: registrations.checkedInAt,
      createdAt: registrations.createdAt,
      source: registrations.source,
      formDoneAt: registrations.formDoneAt,
    })
    .from(registrations)
    .innerJoin(users, eq(users.id, registrations.userId))
    .where(filterWhere(eventId, f))
    .orderBy(asc(sql`case ${registrations.status} when 'confirmed' then 0 when 'waitlisted' then 1 else 2 end`), asc(registrations.createdAt))
    .limit(limit);
}

export async function registrationCounts(db: DbOrTx, eventId: string) {
  const [row] = await db
    .select({
      confirmed: sql<number>`count(*) filter (where ${registrations.status} = 'confirmed')::int`,
      waitlisted: sql<number>`count(*) filter (where ${registrations.status} = 'waitlisted')::int`,
      cancelled: sql<number>`count(*) filter (where ${registrations.status} = 'cancelled')::int`,
      checkedIn: sql<number>`count(*) filter (where ${registrations.checkedInAt} is not null)::int`,
    })
    .from(registrations)
    .where(eq(registrations.eventId, eventId));
  return row ?? { confirmed: 0, waitlisted: 0, cancelled: 0, checkedIn: 0 };
}

/** For the scanner's manual search: confirmed people not yet checked in first. */
export async function searchForCheckIn(db: DbOrTx, eventId: string, q: string) {
  if (q.trim().length < 2) return [];
  return db
    .select({
      id: registrations.id,
      name: users.name,
      email: users.email,
      status: registrations.status,
      checkedInAt: registrations.checkedInAt,
    })
    .from(registrations)
    .innerJoin(users, eq(users.id, registrations.userId))
    .where(filterWhere(eventId, { q }))
    .orderBy(asc(sql`${registrations.status} <> 'confirmed'`), desc(isNull(registrations.checkedInAt)), asc(users.name))
    .limit(10);
}

/** RFC 4180 CSV. Prefixes cells starting with = + - @ so spreadsheets don't run them as formulas. */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: string | number | boolean | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
