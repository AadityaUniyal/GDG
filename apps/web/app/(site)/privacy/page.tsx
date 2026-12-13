import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-medium">Privacy notice</h1>
      <div className="mt-6 space-y-4 text-lg">
        <p>
          We collect only what we need to run events: your name and email from Google sign-in, and the answers you
          give on an event&apos;s registration form. We don&apos;t sell or share your data with sponsors.
        </p>
        <p className="rounded-xl border-2 border-dashed border-ink p-4 text-base text-ink-muted">
          Draft: must be reviewed against the Digital Personal Data Protection Act, 2023 with the university before
          launch (DESIGN.md §12.3), including retention periods and how to request deletion.
        </p>
      </div>
    </div>
  );
}
