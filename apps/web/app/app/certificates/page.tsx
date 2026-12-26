import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listMyCertificates } from "@gdg/core/modules/certificates";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";
import { CopyButton } from "@/components/pass/copy-button";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Certificates" };

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const KIND_TONE: Record<string, string> = {
  participation: "bg-g-blue-pastel",
  volunteer: "bg-g-green-pastel",
  speaker: "bg-g-yellow-pastel",
  winner: "bg-g-red-pastel",
  organizer: "bg-g-green-pastel",
};

export default function CertificatesPage() {
  return (
    <div className="space-y-8">
      <PageHeader icon="scroll" tone="bg-g-yellow-pastel" eyebrow="Proof you were there" title="Certificates" />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2" aria-busy="true">{[0, 1].map((i) => <Skeleton key={i} className="h-44" />)}</div>}>
        <Certificates />
      </Suspense>
    </div>
  );
}

async function Certificates() {
  const { user } = await getMember();
  const certs = await listMyCertificates(db, user.id);

  if (certs.length === 0) {
    return (
      <div className="pass-empty rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
        <EmptyState title="No certificates yet">
          Organisers issue certificates after an event: for in-person events, to everyone checked in at the door; for online events, to everyone who attended every session and finished every task. Each one has a code anyone can verify on the GDG GEU site, so you can put it on your CV or LinkedIn.
        </EmptyState>
      </div>
    );
  }

  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {certs.map((c, i) => {
        const revoked = Boolean(c.revokedAt);
        return (
          // Revoked: dim the card (dashed border, grey fill, no shadow), not the text. opacity-60 took text to ~2.6:1.
          <li
            key={c.id}
            className={cn("rise-in rounded-[var(--radius-card)] border-2 p-5", revoked ? "border-dashed border-ink/40 bg-off-white" : "border-ink bg-white shadow-tone")}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-start justify-between gap-3">
              <span className={cn("rounded-full px-3 py-0.5 text-sm font-medium capitalize ring-1 ring-ink/15", KIND_TONE[c.kind])}>{c.kind}</span>
              {revoked && <span className="rounded-full bg-g-red-text px-3 py-0.5 text-sm font-medium text-white">Revoked</span>}
            </div>
            <h2 className="mt-3 text-xl leading-snug font-medium">{c.event.title}</h2>
            <p className="font-mono text-xs text-ink-muted">Issued {DATE.format(c.issuedAt)}</p>
            <div className={cn("mt-4 flex flex-wrap items-center gap-2 rounded-2xl p-2 pl-3", revoked ? "bg-white" : "bg-off-white")}>
              <code className="font-mono text-sm font-medium">{c.verifyCode}</code>
              <span className="ml-auto flex gap-2">
                <CopyButton text={c.verifyCode} label="Copy code" />
              </span>
            </div>
            {!revoked && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/app/certificates/${c.id}`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">
                  View certificate <Icon name="arrow" size={18} />
                </Link>
                <a href={`/verify/${c.verifyCode}`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium hover:bg-off-white [--press:var(--color-ink)]">
                  Public verify link
                </a>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
