import type { Metadata } from "next";
import { Suspense } from "react";
import { authProviders } from "@gdg/core/lib/auth/providers";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-medium">Sign in</h1>
      <p className="mt-2 text-ink-muted">Use your Google account. Students, alumni and guests are all welcome.</p>
      <Suspense>
        <LoginForm google={authProviders.google} devLogin={authProviders.devLogin} />
      </Suspense>
    </div>
  );
}
