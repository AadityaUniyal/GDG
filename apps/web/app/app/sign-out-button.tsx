"use client";

import { useState } from "react";
import { authClient } from "@gdg/core/lib/auth/client";
import { Icon } from "@/components/icons";

/** Signs out, then does a full navigation: the site is a different app, so the client router can't go there. */
export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    await authClient.signOut();
    window.location.assign("/");
  };
  if (compact) {
    return (
      <button type="button" onClick={signOut} disabled={busy} aria-label="Sign out" title="Sign out" className="grid size-10 place-items-center rounded-xl hover:bg-white disabled:opacity-50">
        <Icon name="logout" size={18} />
      </button>
    );
  }
  return (
    <button type="button" onClick={signOut} disabled={busy} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium disabled:opacity-50 [--press:var(--color-ink)]">
      <Icon name="logout" size={18} /> {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
