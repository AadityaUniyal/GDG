import type { Metadata } from "next";
import { SiteHero } from "@/components/site-hero";

export const metadata: Metadata = { title: "Code of Conduct" };

export default function CodeOfConductPage() {
  return (
    <div className="tone-green">
      <SiteHero tone="green" eyebrow="community" title="Code of Conduct" narrow />
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-lg sm:px-6">
        <p className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone sm:p-6">
          Our events and online spaces must be welcoming, safe and harassment-free for everyone.
        </p>
        <p className="rounded-xl border-2 border-dashed border-ink bg-g-green-pastel/40 p-4 text-base text-ink-muted">
          Draft: adopt the official Google Developer Groups community guidelines and add the chapter&apos;s reporting
          contact before launch.
        </p>
      </div>
    </div>
  );
}
