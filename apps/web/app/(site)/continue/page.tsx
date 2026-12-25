import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { can } from "@gdg/core/lib/auth/permissions";
import { getViewer } from "@gdg/core/lib/auth/rbac";
import { roleLabel } from "@gdg/core/lib/auth/role-info";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Continue as", robots: { index: false, follow: false } };

/**
 * Shown right after sign-in to anyone who can open the Console: pick the Console (organising) or GDG Pass
 * (taking part, like any participant). Everyone else never sees it: /dashboard sends them straight to GDG Pass.
 */
export default function ContinuePage() {
  return (
    <section aria-labelledby="continue-h" className="relative overflow-hidden border-b-2 border-ink bg-g-blue-pastel">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] border-2 border-ink bg-white/60" />}>
          <Chooser />
        </Suspense>
      </div>
    </section>
  );
}

const CHOICES = [
  {
    href: "/admin",
    label: "Admin",
    title: "Console",
    body: "Run events, check people in, manage the team and roles.",
    bg: "bg-g-yellow-pastel",
    mark: "bg-g-yellow",
  },
  {
    href: "/app",
    label: "Participant",
    title: "GDG Pass",
    body: "Your tickets, registrations, badges and certificates, as any participant sees them.",
    bg: "bg-g-green-pastel",
    mark: "bg-g-green",
  },
] as const;

async function Chooser() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=%2Fdashboard");
  if (!can(viewer.roles, "admin:access")) redirect("/app");
  const roles = viewer.roles.filter((r) => r !== "member").map(roleLabel).join(" · ");

  return (
    <div className="pop-in rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-hard-lg sm:p-8">
      <div className="flex items-center gap-3">
        <BuddyAvatar mood="wave" size={56} className="shrink-0" />
        <MonoLabel>{"// Signed in"}</MonoLabel>
      </div>
      <h1 id="continue-h" className="mt-4 text-3xl font-medium tracking-tight sm:text-4xl">
        Continue as
      </h1>
      <p className="mt-2 text-ink-muted">
        {viewer.user.name} · <span className="break-all">{viewer.user.email}</span>
        {roles && <span className="ml-2 inline-block rounded-full border-2 border-ink bg-g-yellow-pastel px-2 text-xs font-medium text-ink">{roles}</span>}
      </p>

      {/* Plain <a>: /admin and /app have their own layouts and launch screens, so a full load is what we want. */}
      <ul className="mt-7 grid gap-4 sm:grid-cols-2">
        {CHOICES.map((c) => (
          <li key={c.href}>
            <a
              href={c.href}
              className={`press group flex h-full flex-col rounded-[var(--radius-tile)] border-2 border-ink ${c.bg} p-5 [--press:var(--color-ink)]`}
            >
              <span className="flex items-center gap-2 font-mono text-xs tracking-widest uppercase">
                <span aria-hidden="true" className={`size-3 rounded-full border-2 border-ink ${c.mark}`} />
                {c.label}
              </span>
              <span className="mt-3 text-2xl font-medium">{c.title}</span>
              <span className="mt-1 text-ink-muted">{c.body}</span>
              <span className="mt-4 font-medium underline-offset-4 group-hover:underline">Open {c.title} →</span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-ink/20 pt-5">
        <p className="text-sm text-ink-muted">You can switch any time: the Console has an “Open GDG Pass” link, and the site header has Dashboard.</p>
        <SignOutButton />
      </div>
    </div>
  );
}
