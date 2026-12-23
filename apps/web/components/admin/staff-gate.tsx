import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import type { Role } from "@gdg/core/db/schema";
import { can, type Permission } from "@gdg/core/lib/auth/permissions";
import { getViewer } from "@gdg/core/lib/auth/rbac";

export type Viewer = { user: { id: string; name: string; email: string }; roles: Role[] };

/**
 * Server-side page guard. Reads the session, so render it inside <Suspense>.
 * Server actions and route handlers re-check with `requirePermission`: this only decides what to show.
 */
export async function StaffGate({
  permission,
  next = "/admin",
  children,
}: {
  permission: Permission;
  next?: string;
  children: (viewer: Viewer) => ReactNode | Promise<ReactNode>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!can(viewer.roles, permission)) return <NoAccess />;
  return <>{await children(viewer)}</>;
}

export function NoAccess() {
  return (
    <div className="rounded-[var(--radius-card)] border-2 border-ink bg-g-red-pastel p-8">
      <h1 className="text-2xl font-medium">You don&apos;t have access to this page</h1>
      <p className="mt-2">
        Ask the chapter lead to give your account the right role. If you just got one, sign out and back in.
      </p>
    </div>
  );
}
