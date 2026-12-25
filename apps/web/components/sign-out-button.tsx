"use client";

import { useState } from "react";
import { authClient } from "@gdg/core/lib/auth/client";
import { Icon } from "@/components/icons";

/**
 * Signs out, then replaces the current page with the sign-in page (full navigation, not the client router).
 * `replace` keeps the signed-in page out of history, so Back can't reopen the Console or GDG Pass from cache.
 * If the sign-out request fails we still leave: the session cookie may already be gone, and staying on a
 * page that looks signed in is worse.
 */
export function SignOutButton({ variant = "pill" }: { variant?: "pill" | "compact" | "rail" }) {
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    try {
      await authClient.signOut();
    } finally {
      window.location.replace("/login?signedout=1");
    }
  };
  if (variant === "compact") {
    return (
      <button type="button" onClick={signOut} disabled={busy} aria-label="Sign out" title="Sign out" className="grid size-10 place-items-center rounded-xl hover:bg-white disabled:opacity-50">
        <Icon name="logout" size={18} />
      </button>
    );
  }
  if (variant === "rail") {
    return (
      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-50"
      >
        <Icon name="logout" size={18} /> {busy ? "Signing out…" : "Sign out"}
      </button>
    );
  }
  return (
    <button type="button" onClick={signOut} disabled={busy} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium disabled:opacity-50 [--press:var(--color-ink)]">
      <Icon name="logout" size={18} /> {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
