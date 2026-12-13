import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Verify a certificate" };

/** Anyone (a recruiter, a professor) can check a GDG GEU certificate by its code. */
export default function VerifyPage() {
  async function lookUp(fd: FormData) {
    "use server";
    const code = String(fd.get("code") ?? "").trim().toUpperCase().replace(/\s+/g, "");
    redirect(`/verify/${encodeURIComponent(code || "-")}`);
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <p className="font-mono text-sm text-ink-muted uppercase">Certificates</p>
      <h1 className="mt-2 text-4xl font-medium">Verify a certificate</h1>
      <p className="mt-3 text-lg text-ink-muted">Enter the code printed at the bottom of the certificate, like GDG-GEU-7K3M-Q9XA.</p>
      <form action={lookUp} className="mt-8 flex flex-wrap gap-3">
        <label htmlFor="code" className="sr-only">Certificate code</label>
        <input id="code" name="code" required autoComplete="off" spellCheck={false} placeholder="GDG-GEU-XXXX-XXXX" className="min-h-12 flex-1 rounded-full border-2 border-ink px-5 font-mono uppercase" />
        <button type="submit" className="min-h-12 rounded-full border-2 border-ink bg-ink px-6 font-medium text-white">Verify</button>
      </form>
    </div>
  );
}
