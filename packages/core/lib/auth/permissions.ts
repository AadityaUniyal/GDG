import type { Role } from "@gdg/core/db/schema";

/**
 * Role-based access control (DESIGN.md §11). Roles are stored in `user_roles`; permissions
 * are derived here in code so they are reviewed in pull requests, not edited in a dashboard.
 * Pure module: safe to import from tests and client components (no DB, no secrets).
 */
export type Permission =
  | "admin:access"
  | "events:manage"
  | "registrations:read"
  | "registrations:export"
  | "registrations:manage"
  | "checkin"
  | "audit:read"
  | "roles:manage"
  | "analytics:read"
  | "announcements:manage"
  | "certificates:manage"
  | "tasks:manage"
  | "buddy:manage";

const GRANTS: Record<Permission, readonly Role[]> = {
  "admin:access": ["volunteer", "core", "event_head", "lead", "faculty", "admin"],
  "events:manage": ["core", "event_head", "lead", "admin"],
  "registrations:read": ["core", "event_head", "lead", "faculty", "admin"],
  "registrations:export": ["event_head", "lead", "faculty", "admin"],
  "registrations:manage": ["core", "event_head", "lead", "admin"],
  checkin: ["volunteer", "core", "event_head", "lead", "admin"],
  "audit:read": ["lead", "faculty", "admin"],
  "roles:manage": ["lead", "admin"],
  "analytics:read": ["core", "event_head", "lead", "faculty", "admin"],
  "announcements:manage": ["core", "event_head", "lead", "admin"],
  "certificates:manage": ["event_head", "lead", "faculty", "admin"],
  // Every staff member sees the board and moves their own cards; this is for creating and assigning.
  "tasks:manage": ["core", "event_head", "lead", "admin"],
  "buddy:manage": ["lead", "admin"],
};

export function can(roles: readonly Role[], permission: Permission): boolean {
  return roles.some((r) => GRANTS[permission].includes(r));
}

/** Roles a lead may grant. Only an admin can create another admin. */
export function grantableRoles(actorRoles: readonly Role[]): Role[] {
  if (actorRoles.includes("admin")) return ["volunteer", "core", "event_head", "lead", "faculty", "admin"];
  if (actorRoles.includes("lead")) return ["volunteer", "core", "event_head", "lead", "faculty"];
  return [];
}

/** Where "Dashboard" takes someone: the Console for staff, GDG Pass for members. */
export function dashboardFor(roles: readonly Role[]): "/admin" | "/app" {
  return can(roles, "admin:access") ? "/admin" : "/app";
}

/** Every permission the given roles hold (for building permission-aware navigation). */
export function permissionsFor(roles: readonly Role[]): Permission[] {
  return (Object.keys(GRANTS) as Permission[]).filter((p) => can(roles, p));
}
