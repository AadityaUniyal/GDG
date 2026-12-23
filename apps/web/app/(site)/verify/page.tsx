import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteHero } from "@/components/site-hero";

export const metadata: Metadata = { title: "Verify a certificate" };

/** Anyone (a recruiter, a professor) can check a GDG GEU certificate by its code. */
export default function VerifyPage() {
  async function lookUp(fd: FormData) {
    "use server";
    const code = String(fd.get("code") ?? "").trim().toUpperCase().replace(/\s+/g, "");
    redirect(`/verify/${encodeURIComponent(code || "-")}`);
  }
  return (
    <div className="tone-yellow">
      <SiteHero tone="yellow" eyebrow="certificates" title="Verify a certificate" narrow>
        Every GDG GEU certificate has a code printed at the bottom, like GDG-GEU-7K3M-Q9XA. Enter it to check who it
        was issued to and for which event.
      </SiteHero>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <form action={lookUp} className="flex flex-wrap gap-3 rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone sm:p-6">
          <label htmlFor="code" className="w-full font-mono text-xs tracking-wide uppercase">
            Certificate code
          </label>
          <input id="code" name="code" required autoComplete="off" spellCheck={false} placeholder="GDG-GEU-XXXX-XXXX" className="min-h-12 flex-1 rounded-full border-2 border-ink bg-off-white px-5 font-mono uppercase" />
          <button type="submit" className="press min-h-12 rounded-full border-2 border-ink bg-ink px-6 font-medium text-white">Verify</button>
        </form>
      </div>
    </div>
  );
}
