"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useTransition } from "react";
import type { Role } from "@gdg/core/db/schema";
import { ROLE_INFO, ROLE_ORDER } from "@gdg/core/lib/auth/role-info";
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
    <form action={formAction} className="grid gap-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium">Email they sign in with</label>
        <input id="email" name="email" type="email" required className="mt-1 min-h-11 w-full rounded-xl border-2 border-ink px-3 sm:w-80" />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Role</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {ROLE_ORDER.map((r, i) => {
            const allowed = roles.includes(r);
            return (
              <label
                key={r}
                className={`flex items-start gap-3 rounded-xl border-2 border-ink p-3 transition-colors ${
                  allowed
                    ? "cursor-pointer bg-off-white has-[:checked]:bg-g-blue-pastel has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
                    : "cursor-not-allowed border-dashed bg-white opacity-70"
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value={r}
                  required
                  disabled={!allowed}
                  defaultChecked={allowed && i === ROLE_ORDER.findIndex((x) => roles.includes(x))}
                  className="mt-1 size-4 shrink-0 accent-ink"
                />
                <span>
                  <span className="block font-medium">{ROLE_INFO[r].label}</span>
                  <span className="mt-0.5 block text-sm text-ink-muted">{ROLE_INFO[r].caption}</span>
                  {!allowed && <span className="mt-1 block font-mono text-xs uppercase">Only an admin can grant this</span>}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Granting…" : "Grant role"}</Button>
        <p role="status" aria-live="polite" className={`font-medium ${state?.ok ? "text-g-green-text" : "text-g-red-text"}`}>
          {state?.message}
        </p>
      </div>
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
