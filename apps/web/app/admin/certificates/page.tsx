import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listAdminEvents } from "@gdg/core/modules/events";
import { issueCertificatesAction, listEventCertificateRows, revokeCertificateAction, setCertificateKindAction } from "@gdg/core/modules/certificates";
import { cn } from "@gdg/ui/ui/cn";
import { StaffGate } from "@/components/admin/staff-gate";
import { ConsoleHeader } from "@/components/console/header";
import { IssueAllForm, KindSelect, RevokeButton } from "./controls";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Certificates" };

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function CertificatesPage(props: PageProps<"/admin/certificates">) {
  return (
    <>
      <ConsoleHeader eyebrow="Run events" title="Certificates" description="Only people who earned one can get it: checked in at the door, or for online events present at every session with every task accepted. Each has a public verify code." />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Certificates searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Certificates({ searchParams }: Pick<PageProps<"/admin/certificates">, "searchParams">) {
  await connection();
  const sp = await searchParams;
  const selected = typeof sp.event === "string" ? sp.event : null;
  return (
    <StaffGate permission="certificates:manage" next="/admin/certificates">
      {async () => {
        const now = new Date();
        const past = (await listAdminEvents(db)).filter((e) => e.startsAt < now && e.status !== "cancelled" && e.status !== "draft");
        const event = past.find((e) => e.id === selected) ?? past[0];
        if (!event) return <p className="mt-8 text-ink-muted">No past events yet. Certificates can be issued once an event has happened.</p>;
        const rows = await listEventCertificateRows(db, event.id);
        const unissued = rows.filter((r) => !r.certificateId).length;

        return (
          <div className="mt-8 grid gap-6 lg:grid-cols-[16rem_1fr]">
            <nav aria-label="Past events" className="space-y-1">
              <p className="px-2 font-mono text-[11px] tracking-widest text-ink-muted uppercase">Past events</p>
              {past.map((e) => (
                <Link
                  key={e.id}
                  href={`/admin/certificates?event=${e.id}`}
                  aria-current={e.id === event.id ? "page" : undefined}
                  className={cn("block rounded-xl px-3 py-2 text-sm", e.id === event.id ? "bg-ink text-white" : "hover:bg-white")}
                >
                  <span className="block font-medium">{e.title}</span>
                  <span className={cn("font-mono text-[11px]", e.id === event.id ? "text-white/70" : "text-ink-muted")}>
                    {DATE.format(e.startsAt)} · {e.checkedIn} checked in
                  </span>
                </Link>
              ))}
            </nav>

            <section className="min-w-0 console-card rounded-2xl border border-ink/10 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink/10 p-5">
                <div>
                  <h2 className="text-lg font-medium">{event.title}</h2>
                  <p className="text-sm text-ink-muted">
                    {rows.length} earned · {rows.length - unissued} certificates
                  </p>
                </div>
                <IssueAllForm action={issueCertificatesAction.bind(null, event.id)} pending={unissued} />
              </div>
              {rows.length === 0 ? (
                <EmptyState compact title="No one to certify yet">Certificates go to people checked in at the door, or for online events to people present at every session with every task accepted. Nobody qualifies yet.</EmptyState>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-ink/10 font-mono text-[11px] text-ink-muted uppercase">
                        <th className="px-5 py-2 font-normal">Attendee</th>
                        <th className="px-3 py-2 font-normal">Certificate</th>
                        <th className="px-3 py-2 font-normal">Verify code</th>
                        <th className="px-3 py-2 font-normal"><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.registrationId} className={cn("border-b border-ink/5 last:border-0", r.revokedAt && "opacity-60")}>
                          <td className="px-5 py-2.5">
                            <span className="block font-medium">{r.name}</span>
                            <span className="text-xs text-ink-muted">{r.email}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <KindSelect current={(r.kind as "participation" | null) ?? null} setKind={setCertificateKindAction.bind(null, r.registrationId)} label={`Certificate type for ${r.name}`} revoked={Boolean(r.revokedAt)} />
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs">
                            {r.verifyCode ? (
                              r.revokedAt ? (
                                <span className="text-g-red-text">Revoked</span>
                              ) : (
                                <a href={`/verify/${r.verifyCode}`} className="underline underline-offset-2">{r.verifyCode}</a>
                              )
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {r.certificateId && !r.revokedAt && <RevokeButton revoke={revokeCertificateAction.bind(null, r.certificateId)} name={r.name} />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        );
      }}
    </StaffGate>
  );
}
