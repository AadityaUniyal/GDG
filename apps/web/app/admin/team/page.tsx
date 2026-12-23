import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { GrantRoleForm, RevokeRole } from "@/components/admin/role-forms";
import { StaffGate } from "@/components/admin/staff-gate";
import { grantableRoles } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { grantRoleAction, listStaff, revokeRoleAction } from "@gdg/core/modules/members";

export const metadata: Metadata = { title: "Roles" };

const ROLE_HELP = [
  ["volunteer", "Check people in at the door."],
  ["core", "Create and edit events, see registrations, cancel registrations."],
  ["lead", "Everything core can do, plus CSV export, audit log and managing roles."],
  ["faculty", "Read-only oversight: registrations, exports and the audit log."],
  ["admin", "Full access, including creating other admins. Keep this to two people."],
] as const;

export default function TeamRolesPage() {
  return (
    <Suspense fallback={<p aria-busy="true">Loading…</p>}>
      <Roles />
    </Suspense>
  );
}

async function Roles() {
  await connection();
  return (
    <StaffGate permission="roles:manage" next="/admin/team">
      {async (viewer) => {
        const staff = await listStaff(db);
        const grantable = grantableRoles(viewer.roles);
        return (
          <>
            <h1 className="text-4xl font-medium">Roles</h1>
            <p className="mt-2 max-w-2xl text-ink-muted">
              Everyone who signs in is a member. Give extra roles only to people who need them, and remove them when
              someone leaves the core team (DESIGN.md §23 handover).
            </p>

            <section aria-labelledby="grant-h" className="console-card mt-8 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
              <h2 id="grant-h" className="text-xl font-medium">Grant a role</h2>
              <div className="mt-3">
                <GrantRoleForm action={grantRoleAction} roles={grantable} />
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
                {ROLE_HELP.map(([r, d]) => (
                  <div key={r} className="contents">
                    <dt className="font-mono uppercase">{r}</dt>
                    <dd className="text-ink-muted">{d}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="staff-h" className="mt-8">
              <h2 id="staff-h" className="text-xl font-medium">People with roles ({staff.length})</h2>
              <ul className="mt-3 divide-y-2 divide-off-white console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white">
                {staff.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <div>
                      <p className="font-medium">{s.name}{s.id === viewer.user.id && " (you)"}</p>
                      <p className="text-sm text-ink-muted">{s.email}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {s.roles.filter((r) => r !== "member").map((r) => (
                        <span key={r} className="inline-flex items-center rounded-full border-2 border-ink bg-g-blue-pastel px-3 py-0.5 text-sm">
                          {r}
                          {s.id !== viewer.user.id && grantable.includes(r) && (
                            <RevokeRole label={`Remove ${r} from ${s.name}`} revoke={revokeRoleAction.bind(null, s.id, r)} />
                          )}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        );
      }}
    </StaffGate>
  );
}
