import type { Role } from "@gdg/core/db/schema";

/**
 * How each chapter-wide role is named and explained in the Console. Captions describe what GRANTS in
 * permissions.ts allows, so change them together (tests/unit/admin-units.test.ts checks the key lines).
 * Pure module: safe in client components.
 */
export const ROLE_INFO: Record<Role, { label: string; caption: string }> = {
  member: {
    label: "Member",
    caption: "Everyone who signs in. Registers for events and keeps tickets, badges and a profile in GDG Pass.",
  },
  volunteer: {
    label: "Volunteer",
    caption: "Checks people in at the door and moves their own task cards. Opens the Console, nothing else.",
  },
  core: {
    label: "Core team",
    caption: "Creates and edits events, handles registrations, check-in, announcements and tasks, and sees analytics.",
  },
  event_head: {
    label: "Event head",
    caption:
      "Runs events end to end: everything the core team does, plus CSV exports and certificates. Can't change roles or read the audit log.",
  },
  lead: {
    label: "Lead",
    caption: "Runs the chapter: everything an event head does, plus roles, the audit log and buddy matching. Can't make admins.",
  },
  faculty: {
    label: "Faculty advisor",
    caption: "Oversight: reads registrations, analytics and the audit log, exports CSVs and signs off certificates. Can't edit events.",
  },
  admin: {
    label: "Admin",
    caption: "Full access, including making other admins. Owner emails get it automatically; keep it to one or two people.",
  },
};

/** Display order, least to most access, with faculty beside the people it oversees. */
export const ROLE_ORDER: readonly Role[] = ["volunteer", "core", "event_head", "lead", "faculty", "admin"];

export const roleLabel = (role: Role) => ROLE_INFO[role]?.label ?? role;
