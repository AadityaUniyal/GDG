"use server";

import type { Role } from "@gdg/core/db/schema";
import { roleEnum } from "@gdg/core/db/schema";
import { roleLabel } from "@gdg/core/lib/auth/role-info";
import { ForbiddenError, requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { grantRole, revokeRole, RoleError } from "./roles";
import { rethrowNextError } from "@gdg/core/lib/action-state";

export type RoleActionState = { ok: boolean; message: string } | null;

function fail(err: unknown): RoleActionState {
  rethrowNextError(err);
  if (err instanceof ForbiddenError) return { ok: false, message: "You don't have permission to manage roles." };
  if (err instanceof RoleError) return { ok: false, message: err.message };
  console.error("role action failed", err);
  return { ok: false, message: "Something went wrong." };
}

const isRole = (v: unknown): v is Role => (roleEnum.enumValues as readonly unknown[]).includes(v);

export async function grantRoleAction(_prev: RoleActionState, fd: FormData): Promise<RoleActionState> {
  try {
    const { user, roles } = await requirePermission("roles:manage");
    const email = String(fd.get("email") ?? "");
    const role = fd.get("role");
    if (!email.includes("@") || !isRole(role)) return { ok: false, message: "Enter an email and pick a role" };
    const target = await grantRole(db, { id: user.id, roles }, email, role);
    return { ok: true, message: `${target.name} now has the ${roleLabel(role)} role.` };
  } catch (err) {
    return fail(err);
  }
}

export async function revokeRoleAction(userId: string, role: Role): Promise<RoleActionState> {
  try {
    const { user, roles } = await requirePermission("roles:manage");
    await revokeRole(db, { id: user.id, roles }, userId, role);
    return { ok: true, message: `Removed ${roleLabel(role)}.` };
  } catch (err) {
    return fail(err);
  }
}
