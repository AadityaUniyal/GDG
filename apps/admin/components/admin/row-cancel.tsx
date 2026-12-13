"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function RowCancel({ name, cancel }: { name: string; cancel: () => Promise<{ ok: boolean; message: string }> }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  if (msg) return <span role="status" className="text-xs">{msg}</span>;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Cancel ${name}'s registration? They'll be emailed, and the seat goes to the waitlist.`)) return;
        start(async () => {
          const res = await cancel();
          setMsg(res.message);
          router.refresh();
        });
      }}
      className="min-h-11 rounded-full px-3 text-sm text-g-red-text underline underline-offset-4 disabled:opacity-50"
    >
      {pending ? "…" : "Cancel"}
    </button>
  );
}
