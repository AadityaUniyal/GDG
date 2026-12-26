import { and, desc, eq, isNull } from "drizzle-orm";
import { earnedCertificate } from "./eligibility";
import { certificates, events, registrations, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

export async function listMyCertificates(db: DbOrTx, userId: string) {
  return db
    .select({
      id: certificates.id,
      kind: certificates.kind,
      verifyCode: certificates.verifyCode,
      issuedAt: certificates.issuedAt,
      revokedAt: certificates.revokedAt,
      event: { title: events.title, slug: events.slug, kind: events.kind, startsAt: events.startsAt },
    })
    .from(certificates)
    .innerJoin(registrations, eq(registrations.id, certificates.registrationId))
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(eq(registrations.userId, userId))
    .orderBy(desc(certificates.issuedAt));
}

/** Public verification. Returns only what a certificate itself shows: name, event, kind, date. */
export async function findByVerifyCode(db: DbOrTx, code: string) {
  const normalised = code.trim().toUpperCase();
  if (!/^GDG-GEU-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(normalised)) return null;
  const [row] = await db
    .select({
      kind: certificates.kind,
      verifyCode: certificates.verifyCode,
      issuedAt: certificates.issuedAt,
      revokedAt: certificates.revokedAt,
      name: users.name,
      eventTitle: events.title,
      eventSlug: events.slug,
      eventStartsAt: events.startsAt,
    })
    .from(certificates)
    .innerJoin(registrations, eq(registrations.id, certificates.registrationId))
    .innerJoin(events, eq(events.id, registrations.eventId))
    .innerJoin(users, eq(users.id, registrations.userId))
    .where(eq(certificates.verifyCode, normalised))
    .limit(1);
  return row ?? null;
}

/** Everyone who earned a certificate for the event (eligibility.ts) and their certificate, if any (admin issuing view). */
export async function listEventCertificateRows(db: DbOrTx, eventId: string) {
  return db
    .select({
      registrationId: registrations.id,
      name: users.name,
      email: users.email,
      checkedInAt: registrations.checkedInAt,
      certificateId: certificates.id,
      kind: certificates.kind,
      verifyCode: certificates.verifyCode,
      revokedAt: certificates.revokedAt,
    })
    .from(registrations)
    .innerJoin(users, eq(users.id, registrations.userId))
    .leftJoin(certificates, eq(certificates.registrationId, registrations.id))
    .where(and(eq(registrations.eventId, eventId), earnedCertificate))
    .orderBy(users.name);
}

export async function countUnissued(db: DbOrTx, eventId: string) {
  const rows = await db
    .select({ id: registrations.id })
    .from(registrations)
    .leftJoin(certificates, eq(certificates.registrationId, registrations.id))
    .where(and(eq(registrations.eventId, eventId), earnedCertificate, isNull(certificates.id)));
  return rows.length;
}
