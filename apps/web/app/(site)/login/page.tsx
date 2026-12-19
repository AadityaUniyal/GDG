import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { authProviders } from "@gdg/core/lib/auth/providers";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { LineIcon } from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { LoginForm, LoginFormFromUrl } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

// What signing in unlocks. Each line is a feature GDG Pass has today.
const perks = [
  { icon: "ticket", title: "Event tickets", body: "Register in a tap and show the QR at the door.", bg: "bg-g-blue-pastel" },
  { icon: "studyJam", title: "Badges and certificates", body: "Badges grow as you check in. Certificates arrive after the event, with a code anyone can verify.", bg: "bg-g-green-pastel" },
  { icon: "workshop", title: "Your builder profile", body: "Share your projects and skills on one public page.", bg: "bg-g-yellow-pastel" },
] as const;

export default function LoginPage() {
  return (
    <section aria-labelledby="sign-in" className="relative overflow-hidden border-b-2 border-ink bg-g-blue-pastel">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-16 md:grid-cols-[minmax(0,26rem)_1fr]">
        <div className="pop-in rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-hard-lg sm:p-8">
          <div className="flex items-center gap-3">
            <BuddyAvatar mood="wave" size={64} className="shrink-0" />
            <MonoLabel>{"// GDG Pass"}</MonoLabel>
          </div>
          <h1 id="sign-in" className="mt-4 text-3xl font-medium tracking-tight sm:text-4xl">
            Sign in
          </h1>
          <p className="mt-2 text-ink-muted">Use your Google account. Students, alumni and guests are all welcome.</p>
          <Suspense fallback={<LoginForm google={authProviders.google} devLogin={authProviders.devLogin} />}>
            <LoginFormFromUrl google={authProviders.google} devLogin={authProviders.devLogin} />
          </Suspense>
          <p className="mt-6 text-sm text-ink-muted">
            New here? Read the{" "}
            <Link href="/code-of-conduct" className="font-medium text-ink underline underline-offset-4">
              Code of Conduct
            </Link>{" "}
            before your first event. The{" "}
            <Link href="/privacy" className="font-medium text-ink underline underline-offset-4">
              privacy notice
            </Link>{" "}
            says what we store.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">What you get</h2>
          <ul className="stagger mt-5 space-y-3">
            {perks.map((p) => (
              <li key={p.title} className={`flex items-start gap-4 rounded-[var(--radius-tile)] border-2 border-ink p-4 ${p.bg}`}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-white">
                  <LineIcon name={p.icon} size={22} />
                </span>
                <span>
                  <span className="block font-medium">{p.title}</span>
                  <span className="block text-ink-muted">{p.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
