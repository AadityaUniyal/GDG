"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useTransition } from "react";
import type { Role } from "@gdg/core/db/schema";
import { Button } from "@gdg/ui/ui/button";
import type { RoleActionState } from "@gdg/core/modules/members";

export function GrantRoleForm({
  action,
  roles,
}: {
  action: (prev: RoleActionState, fd: FormData) => Promise<RoleActionState>;
  roles: Role[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-auto">
        <label htmlFor="email" className="block text-sm font-medium">Email they sign in with</label>
        <input id="email" name="email" type="email" required className="mt-1 min-h-11 w-full rounded-xl border-2 border-ink px-3 sm:w-72" />
      </div>
      <div>
        <label htmlFor="role" className="block text-sm font-medium">Role</label>
        <select id="role" name="role" className="mt-1 min-h-11 rounded-xl border-2 border-ink px-3">
          {roles.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Granting…" : "Grant role"}</Button>
      <p role="status" aria-live="polite" className={`w-full font-medium ${state?.ok ? "text-g-green-text" : "text-g-red-text"}`}>
        {state?.message}
      </p>
    </form>
  );
}

export function RevokeRole({ label, revoke }: { label: string; revoke: () => Promise<RoleActionState> }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={label}
      onClick={() => {
        if (!confirm(`${label}?`)) return;
        start(async () => {
          const res = await revoke();
          if (res && !res.ok) alert(res.message);
          router.refresh();
        });
      }}
      // size-7 keeps the tap target above the 24px WCAG minimum.
      className="ml-1 inline-grid size-7 place-items-center rounded-full text-g-red-text hover:bg-g-red-pastel disabled:opacity-50"
    >
      ✕
    </button>
  );
}
