import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import type { Role } from "@gdg/core/db/schema";
import { userRoles } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { can, type Permission } from "./permissions";
import { getCurrentUser, requireUser } from "./session";

export class ForbiddenError extends Error {
  constructor(public permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
  }
}

/** One roles read per user per render (React cache(); see getCurrentUser). */
export const getUserRoles = cache(async (userId: string): Promise<Role[]> => {
  const rows = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  return rows.map((r) => r.role);
});

/** Current user + roles, or null when signed out. Reads cookies: call inside <Suspense>. Cached per render. */
export const getViewer = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;
  return { user, roles: await getUserRoles(user.id) };
});

/**
 * For server actions and route handlers: throws ForbiddenError (redirects to /login when signed out).
 * Always re-check on the server; hiding a button is not authorisation.
 */
export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  const roles = await getUserRoles(user.id);
  if (!can(roles, permission)) throw new ForbiddenError(permission);
  return { user, roles };
}
