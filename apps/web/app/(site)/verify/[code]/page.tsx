import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { findByVerifyCode } from "@gdg/core/modules/certificates";

export const metadata: Metadata = { title: "Certificate check", robots: { index: false } };

/** A malformed escape (/verify/%E0%A4) makes decodeURIComponent throw; treat it as an unknown code. */
function safeDecode(code: string) {
  try {
    return decodeURIComponent(code);
  } catch {
    return code;
  }
}

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

export default function VerifyCodePage(props: PageProps<"/verify/[code]">) {
  return (
    // The same yellow, dotted backdrop as /verify (certificates are "celebrate" yellow), so the result card
    // doesn't sit on plain white.
    <div className="relative bg-g-yellow-pastel/60">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto max-w-xl px-4 py-16 sm:px-6">
        <Link href="/verify" className="-my-2 inline-block py-2 text-sm font-medium underline underline-offset-4">← Check another code</Link>
        <Suspense fallback={<p className="mt-8" aria-busy="true">Checking…</p>}>
          <Result params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}

async function Result({ params }: Pick<PageProps<"/verify/[code]">, "params">) {
  await connection();
  const { code } = await params;
  const cert = await findByVerifyCode(db, safeDecode(code));

  if (!cert) {
    return (
      <div className="mt-8 rounded-[var(--radius-card)] border-2 border-ink bg-g-red-pastel p-8 shadow-hard">
        <p className="font-mono text-sm uppercase">Not found</p>
        <h1 className="mt-2 text-3xl font-medium">No certificate has this code</h1>
        <p className="mt-2">Check for typos. Codes look like GDG-GEU-7K3M-Q9XA (no letters I, L, O or U).</p>
      </div>
    );
  }
  if (cert.revokedAt) {
    return (
      <div className="mt-8 rounded-[var(--radius-card)] border-2 border-ink bg-g-yellow-pastel p-8 shadow-hard">
        <p className="font-mono text-sm uppercase">Revoked</p>
        <h1 className="mt-2 text-3xl font-medium">This certificate was revoked</h1>
        <p className="mt-2">It was issued for {cert.eventTitle} but is no longer valid.</p>
      </div>
    );
  }
  return (
    <div className="mt-8 rounded-[var(--radius-card)] border-2 border-ink bg-g-green-pastel p-8 shadow-hard">
      <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 font-mono text-sm uppercase">✓ Valid certificate</p>
      <h1 className="mt-4 text-3xl font-medium">{cert.name}</h1>
      <p className="mt-1 text-lg capitalize">{cert.kind} · {cert.eventTitle}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div><dt className="text-ink-muted">Event date</dt><dd className="font-medium">{DATE.format(cert.eventStartsAt)}</dd></div>
        <div><dt className="text-ink-muted">Issued</dt><dd className="font-medium">{DATE.format(cert.issuedAt)}</dd></div>
        <div className="col-span-2"><dt className="text-ink-muted">Code</dt><dd className="font-mono font-medium">{cert.verifyCode}</dd></div>
      </dl>
      <p className="mt-6 text-sm">Issued by GDG on Campus, Graphic Era University. <Link href={`/events/${cert.eventSlug}`} className="underline underline-offset-4">About the event</Link></p>
    </div>
  );
}
