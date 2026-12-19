import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { siteUrl } from "@gdg/core/lib/site";
import { listMyCertificates } from "@gdg/core/modules/certificates";
import { GdgLogo } from "@gdg/ui/brand/brand-lockup";
import { BrandBar } from "@gdg/ui/brand/brand-bar";
import { PrintButton } from "@/components/pass/copy-button";
import { getMember } from "@/lib/member";

export const metadata: Metadata = { title: "Certificate" };

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const HEADLINE: Record<string, string> = {
  participation: "Certificate of Participation",
  volunteer: "Certificate of Volunteering",
  speaker: "Certificate of Appreciation · Speaker",
  winner: "Certificate of Excellence · Winner",
  organizer: "Certificate of Appreciation · Organiser",
};
const LINE: Record<string, string> = {
  participation: "for participating in",
  volunteer: "for volunteering at",
  speaker: "for speaking at",
  winner: "for winning at",
  organizer: "for organising",
};

export default function CertificatePage(props: PageProps<"/app/certificates/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3" data-no-print>
        <Link href="/app/certificates" className="text-sm font-medium underline underline-offset-4">← All certificates</Link>
        <PrintButton />
      </div>
      <Suspense fallback={<div className="aspect-[1.414] skeleton rounded-3xl" aria-busy="true" />}>
        <Certificate params={props.params} />
      </Suspense>
    </div>
  );
}

async function Certificate({ params }: Pick<PageProps<"/app/certificates/[id]">, "params">) {
  const { id } = await params;
  const { user } = await getMember();
  // Owner-only: look it up among the member's own certificates.
  const cert = (await listMyCertificates(db, user.id)).find((c) => c.id === id);
  if (!cert || cert.revokedAt) notFound();

  const verifyUrl = `${siteUrl}/verify/${cert.verifyCode}`;
  const qr = await QRCode.toString(verifyUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1e1e1e", light: "#ffffff" } });

  return (
    // A4 landscape ratio from md up and in print. On phones a fixed ratio is too short for the text, and overflow-hidden
    // (needed for the corner circles) clipped the footer with the date, verify code and QR, so it takes its natural height.
    <article className="certificate relative w-full overflow-hidden rounded-3xl border-2 border-ink bg-white md:aspect-[1.414] print:aspect-[1.414] print:rounded-none print:border-0">
      <BrandBar className="h-3" />
      <div className="absolute -top-16 -right-16 size-56 rounded-full bg-g-blue-pastel" aria-hidden="true" />
      <div className="absolute -bottom-20 -left-12 size-64 rounded-full bg-g-yellow-pastel" aria-hidden="true" />
      <div className="relative flex flex-col gap-8 p-[5%] md:h-[calc(100%-0.75rem)] md:gap-0 print:h-[calc(100%-0.75rem)] print:gap-0">
        <GdgLogo className="h-8 w-auto self-start sm:h-11" />
        <div className="my-auto text-center">
          <p className="font-mono text-xs tracking-widest text-ink-muted uppercase sm:text-sm">{HEADLINE[cert.kind] ?? "Certificate"}</p>
          <p className="mt-3 text-sm text-ink-muted sm:mt-5 sm:text-base">This is to certify that</p>
          <h1 className="mt-1 text-3xl font-medium sm:mt-2 sm:text-6xl">{user.name}</h1>
          <p className="mt-2 text-sm text-ink-muted sm:mt-4 sm:text-base">{LINE[cert.kind] ?? "for"}</p>
          <p className="mt-1 text-xl font-medium sm:text-3xl">{cert.event.title}</p>
          <p className="mt-2 font-mono text-xs text-ink-muted sm:text-sm">{DATE.format(cert.event.startsAt)}</p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="text-xs sm:text-sm">
            <p className="font-medium">GDG on Campus GEU Organisers</p>
            <p className="text-ink-muted">Issued {DATE.format(cert.issuedAt)}</p>
          </div>
          <div className="flex items-end gap-3 text-right">
            <div className="text-[10px] sm:text-xs">
              <p className="text-ink-muted">Verify at {new URL(verifyUrl).host}/verify</p>
              <p className="font-mono font-medium">{cert.verifyCode}</p>
            </div>
            <div className="size-14 sm:size-20 [&>svg]:size-full" role="img" aria-label="QR code linking to the verification page" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
        </div>
      </div>
    </article>
  );
}
