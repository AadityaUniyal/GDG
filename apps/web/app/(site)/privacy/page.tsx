import type { Metadata } from "next";
import { SiteHero } from "@/components/site-hero";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="tone-blue">
      <SiteHero tone="blue" eyebrow="privacy" title="Privacy notice" narrow />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-lg sm:px-6">
        <p className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone sm:p-6">
          We collect only what we need to run events: your name and email from Google sign-in, and the answers you
          give on an event&apos;s registration form. We don&apos;t sell or share your data with sponsors.
        </p>
        <p className="rounded-xl border-2 border-dashed border-ink bg-g-blue-pastel/40 p-4 text-base text-ink-muted">
          Draft: must be reviewed against the Digital Personal Data Protection Act, 2023 with the university before
          launch (DESIGN.md §12.3), including retention periods and how to request deletion.
        </p>
      </div>
    </div>
  );
}
