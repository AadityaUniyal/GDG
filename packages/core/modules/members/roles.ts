/** Role management (admin). Every grant and revoke is audited. */
import { and, eq, ne, sql } from "drizzle-orm";
import { userRoles, users } from "@gdg/core/db/schema";
import type { Role } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import { grantableRoles } from "@gdg/core/lib/auth/permissions";
import { roleLabel } from "@gdg/core/lib/auth/role-info";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";

export class RoleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RoleError";
  }
}

export async function listStaff(db: DbOrTx) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      roles: sql<Role[]>`array_agg(${userRoles.role}::text order by ${userRoles.role})`,
    })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .where(ne(userRoles.role, "member"))
    .groupBy(users.id, users.name, users.email)
    .orderBy(users.name);
}

type Actor = { id: string; roles: readonly Role[] };

export async function grantRole(db: Db, actor: Actor, email: string, role: Role) {
  if (!grantableRoles(actor.roles).includes(role)) throw new RoleError(`You can't grant the ${roleLabel(role)} role`);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()))
      .limit(1);
    if (!user) throw new RoleError("No account with that email. Ask them to sign in once first.");
    const inserted = await tx
      .insert(userRoles)
      .values({ userId: user.id, role, grantedBy: actor.id })
      .onConflictDoNothing()
      .returning({ role: userRoles.role });
    if (inserted.length === 0) throw new RoleError(`${user.name} already has the ${roleLabel(role)} role`);
    await audit(tx, { actorId: actor.id, action: "role.grant", entity: "user", entityId: user.id, after: { role } });
    return user;
  });
}

export async function revokeRole(db: Db, actor: Actor, userId: string, role: Role) {
  if (role === "member") throw new RoleError("Everyone keeps the member role");
  if (userId === actor.id) throw new RoleError("You can't remove your own roles (ask another lead)");
  if (!grantableRoles(actor.roles).includes(role)) throw new RoleError(`You can't remove the ${roleLabel(role)} role`);
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(userRoles)
      .where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)))
      .returning({ role: userRoles.role });
    if (removed.length === 0) throw new RoleError("They don't have that role");
    await audit(tx, { actorId: actor.id, action: "role.revoke", entity: "user", entityId: userId, before: { role } });
  });
}
