"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@gdg/ui/ui/button";
import { authClient } from "@gdg/core/lib/auth/client";
import { safeNext } from "@gdg/core/lib/auth/providers";

type Props = { google: boolean; devLogin: boolean };

/** Reads where to go after sign-in from ?next=. Needs a Suspense boundary (it reads the URL). */
export function LoginFormFromUrl(props: Props) {
  return <LoginForm {...props} next={safeNext(useSearchParams().get("next"))} />;
}

/** The form itself. Rendered with the default destination as the Suspense fallback, so the sign-in
 * button is in the first HTML instead of appearing only once JavaScript has loaded. */
export function LoginForm({ google, devLogin, next = safeNext(null) }: Props & { next?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function signInWithGoogle() {
    setPending(true);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next });
    if (error) {
      setError(error.message ?? "Google sign-in failed");
      setPending(false);
    }
  }

  async function devSignIn(formData: FormData) {
    setPending(true);
    setError(null);
    const email = String(formData.get("email")).toLowerCase();
    const password = String(formData.get("password"));
    const name = String(formData.get("name") || email.split("@")[0]);
    const signIn = await authClient.signIn.email({ email, password });
    const failure = signIn.error ? (await authClient.signUp.email({ email, password, name })).error : null;
    if (failure) {
      setError(failure.message ?? "Sign-in failed");
      setPending(false);
      return;
    }
    // Full navigation: `next` is often /app or /admin, which are separate apps the client router can't reach.
    window.location.assign(next);
  }

  return (
    <div className="mt-8 space-y-8">
      {google ? (
        <Button onClick={signInWithGoogle} disabled={pending} size="lg" className="w-full">
          Continue with Google
        </Button>
      ) : (
        <p className="rounded-xl border-2 border-dashed border-ink p-4 text-sm text-ink-muted">
          Google sign-in isn&apos;t configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see CONTRIBUTING.md).
        </p>
      )}

      {devLogin && (
        <form action={devSignIn} className="space-y-3 rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel p-5">
          <p className="font-medium">Local development sign-in</p>
          <p className="text-sm">Only available when DEV_LOGIN=true and never in production. Creates the account on first use.</p>
          {(["name", "email", "password"] as const).map((f) => (
            <div key={f}>
              <label htmlFor={`dev-${f}`} className="block text-sm font-medium capitalize">
                {f}
                {f === "name" && " (first time only)"}
              </label>
              <input
                id={`dev-${f}`}
                name={f}
                type={f === "password" ? "password" : f === "email" ? "email" : "text"}
                required={f !== "name"}
                minLength={f === "password" ? 8 : undefined}
                autoComplete={f === "password" ? "current-password" : f}
                className="mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2"
              />
            </div>
          ))}
          <Button type="submit" variant="secondary" disabled={pending} className="w-full">
            Sign in (dev)
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="font-medium text-g-red-text">
          {error}
        </p>
      )}
    </div>
  );
}
