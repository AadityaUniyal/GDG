"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useTransition } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { cn } from "@gdg/ui/ui/cn";

const KINDS = ["participation", "volunteer", "speaker", "winner", "organizer"] as const;
type Kind = (typeof KINDS)[number];

export function IssueAllForm({ action, pending: unissued }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; pending: number }) {
  const [state, formAction, busy] = useActionState(action, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <label htmlFor="kind" className="text-sm text-ink-muted">Issue</label>
      <select id="kind" name="kind" defaultValue="participation" className="min-h-10 rounded-lg border border-ink/20 bg-white px-3 text-sm capitalize">
        {KINDS.map((k) => (
          <option key={k} value={k}>{k}</option>
        ))}
      </select>
      <button type="submit" disabled={busy || unissued === 0} className="min-h-10 rounded-lg bg-ink px-4 text-sm font-medium text-white disabled:opacity-40">
        {busy ? "Issuing…" : `Issue to ${unissued} without one`}
      </button>
      <p role="status" aria-live="polite" className={cn("w-full text-sm font-medium", state?.ok ? "text-g-green-text" : "text-g-red-text")}>
        {state?.message}
      </p>
    </form>
  );
}

/** Change one attendee's certificate type (issues it if they have none). Locked once revoked, so a type change can't quietly reissue it. */
export function KindSelect({
  current,
  setKind,
  label,
  revoked = false,
}: {
  current: Kind | null;
  setKind: (k: Kind) => Promise<ActionState>;
  label: string;
  revoked?: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      aria-label={label}
      value={current ?? ""}
      disabled={pending || revoked}
      title={revoked ? "Revoked certificates can't be changed" : undefined}
      onChange={(e) => {
        const k = e.target.value as Kind;
        start(async () => {
          const res = await setKind(k);
          if (res && !res.ok) alert(res.message);
          router.refresh();
        });
      }}
      className="min-h-9 rounded-lg border border-ink/20 bg-white px-2 text-sm capitalize disabled:opacity-50"
    >
      {!current && <option value="">Not issued</option>}
      {KINDS.map((k) => (
        <option key={k} value={k}>{k}</option>
      ))}
    </select>
  );
}

export function RevokeButton({ revoke, name }: { revoke: (reason: string) => Promise<ActionState>; name: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const reason = prompt(`Revoke ${name}'s certificate? It will show as revoked on the public verify page.\n\nReason (shown to organisers only):`);
        if (reason === null) return;
        start(async () => {
          const res = await revoke(reason);
          if (res && !res.ok) alert(res.message);
          router.refresh();
        });
      }}
      className="min-h-9 rounded-lg px-2 text-sm font-medium text-g-red-text hover:bg-g-red-pastel disabled:opacity-50"
    >
      Revoke
    </button>
  );
}
