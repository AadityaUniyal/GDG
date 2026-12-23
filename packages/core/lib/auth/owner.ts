/**
 * Owner bootstrap: the emails in OWNER_EMAILS always hold the admin role.
 *
 * On every sign-in (and on first sign-up) the auth hooks call `ensureOwnerAdmin`. It only ever *grants*: it never
 * removes anyone's role, and an email outside the list gets nothing from it. The grant is audited like any other,
 * with no actor and `via: "owner_emails"`, so the log shows where the admin came from.
 *
 * Only a verified email counts (Google sign-in verifies it). The local email+password login is the one exception,
 * and it is never on in production (see `authProviders.devLogin`).
 */
import { and, eq } from "drizzle-orm";
import { userRoles } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/** "A@x.com, b@y.com" -> Set { "a@x.com", "b@y.com" }. Blank or missing -> empty set (nobody is an owner). */
export function parseOwnerEmails(raw: string | undefined | null): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

export function isOwnerEmail(email: string | null | undefined, owners: ReadonlySet<string>): boolean {
  return Boolean(email) && owners.has(email!.trim().toLowerCase());
}

/**
 * Give `userId` the admin role if their email is an owner email. Returns true only when a new grant was written.
 * Safe to call on every sign-in: an existing admin row makes it a single cheap no-op.
 */
export async function ensureOwnerAdmin(
  db: DbOrTx,
  user: { id: string; email: string; emailVerified: boolean },
  opts: { owners: ReadonlySet<string>; allowUnverified?: boolean },
): Promise<boolean> {
  if (!isOwnerEmail(user.email, opts.owners)) return false;
  if (!user.emailVerified && !opts.allowUnverified) return false;

  const existing = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(and(eq(userRoles.userId, user.id), eq(userRoles.role, "admin")))
    .limit(1);
  if (existing.length) return false;

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(userRoles)
      .values({ userId: user.id, role: "admin" })
      .onConflictDoNothing()
      .returning({ role: userRoles.role });
    if (!inserted.length) return false;
    await audit(tx, {
      actorId: null,
      action: "role.grant",
      entity: "user",
      entityId: user.id,
      after: { role: "admin", via: "owner_emails" },
    });
    return true;
  });
}
