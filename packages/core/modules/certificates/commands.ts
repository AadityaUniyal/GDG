import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { certificates, registrations } from "@gdg/core/db/schema";
import { UserFacingError } from "@gdg/core/lib/errors";
import { audit } from "@gdg/core/lib/audit";
import { newVerifyCode } from "@gdg/core/lib/codes";
import type { Db } from "@gdg/core/lib/db/types";
import type { CertificateKind } from "@gdg/core/modules/progress/rules";

export const CERTIFICATE_KINDS = ["participation", "winner", "speaker", "volunteer", "organizer"] as const satisfies readonly CertificateKind[];

/**
 * Issues `kind` certificates to every checked-in attendee of the event who has none yet.
 * Idempotent: the unique registration_id means re-running issues nothing twice.
 * Only check-ins qualify, so a certificate always means "was there".
 */
export async function issueForEvent(db: Db, actorId: string, eventId: string, kind: CertificateKind = "participation") {
  return db.transaction(async (tx) => {
    const pending = await tx
      .select({ id: registrations.id })
      .from(registrations)
      .leftJoin(certificates, eq(certificates.registrationId, registrations.id))
      .where(and(eq(registrations.eventId, eventId), isNotNull(registrations.checkedInAt), isNull(certificates.id)));
    if (pending.length === 0) return 0;
    const rows = pending.map((p) => ({ registrationId: p.id, verifyCode: newVerifyCode(), kind }));
    const inserted = await tx.insert(certificates).values(rows).onConflictDoNothing().returning({ id: certificates.id });
    await audit(tx, { actorId, action: "certificates.issue", entity: "event", entityId: eventId, after: { kind, count: inserted.length } });
    return inserted.length;
  });
}

/** Issues (or upgrades) one attendee's certificate to a specific kind, e.g. winner or speaker. */
export async function setCertificateKind(db: Db, actorId: string, registrationId: string, kind: CertificateKind) {
  return db.transaction(async (tx) => {
    const [reg] = await tx
      .select({ id: registrations.id, checkedInAt: registrations.checkedInAt })
      .from(registrations)
      .where(eq(registrations.id, registrationId))
      .limit(1);
    if (!reg?.checkedInAt) throw new UserFacingError("Only checked-in attendees can get a certificate.");
    // Changing the type used to clear the revocation too, quietly making a revoked certificate valid
    // again on /verify and losing the reason. A revoked certificate stays revoked.
    const [existing] = await tx
      .select({ revokedAt: certificates.revokedAt })
      .from(certificates)
      .where(eq(certificates.registrationId, registrationId))
      .for("update")
      .limit(1);
    if (existing?.revokedAt) throw new UserFacingError("This certificate was revoked, so its type can't be changed.");
    const [row] = await tx
      .insert(certificates)
      .values({ registrationId, verifyCode: newVerifyCode(), kind })
      .onConflictDoUpdate({ target: certificates.registrationId, set: { kind } })
      .returning({ id: certificates.id });
    await audit(tx, { actorId, action: "certificates.set_kind", entity: "certificate", entityId: row.id, after: { kind } });
    return row.id;
  });
}

export async function revokeCertificate(db: Db, actorId: string, certificateId: string, reason: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(certificates)
      .set({ revokedAt: new Date(), revokedReason: reason.slice(0, 200) || "Revoked by organisers" })
      .where(and(eq(certificates.id, certificateId), isNull(certificates.revokedAt)))
      .returning({ id: certificates.id });
    if (row) await audit(tx, { actorId, action: "certificates.revoke", entity: "certificate", entityId: row.id, after: { reason } });
    return Boolean(row);
  });
}
