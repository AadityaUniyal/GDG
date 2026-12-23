import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { createAnnouncementAction, deleteAnnouncementAction, listAllAnnouncements, publishAnnouncementAction } from "@gdg/core/modules/announcements";
import { cn } from "@gdg/ui/ui/cn";
import { StaffGate } from "@/components/admin/staff-gate";
import { ActionButton } from "@/components/console/action-button";
import { ConsoleHeader } from "@/components/console/header";
import { Composer } from "./composer";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Announcements" };

const WHEN = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
/** One-line preview: drop the **bold** and [link](url) syntax members never see. */
const plain = (md: string) => md.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
const DOT: Record<string, string> = { info: "bg-g-blue", celebrate: "bg-g-green", urgent: "bg-g-red" };

export default function AnnouncementsPage() {
  return (
    <>
      <ConsoleHeader eyebrow="Community" title="Announcements" description="Posts appear on every member's GDG Pass home. Keep them short and useful: logistics, results, calls for help." />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Announcements />
      </Suspense>
    </>
  );
}

async function Announcements() {
  await connection();
  return (
    <StaffGate permission="announcements:manage" next="/admin/announcements">
      {async () => {
        const now = new Date();
        const rows = await listAllAnnouncements(db);
        return (
          <div className="mt-8 space-y-8">
            <Composer action={createAnnouncementAction} />
            <section aria-labelledby="all">
              <h2 id="all" className="font-mono text-[11px] tracking-widest text-ink-muted uppercase">
                All posts · {rows.length}
              </h2>
              {rows.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed border-ink/15 bg-white">
                  <EmptyState compact title="Nothing posted yet">Write one with the composer. Members only see it once it is published.</EmptyState>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-ink/5 overflow-hidden console-card rounded-2xl border border-ink/10 bg-white">
                  {rows.map((a) => {
                    const live = a.publishedAt && a.publishedAt <= now && (!a.expiresAt || a.expiresAt > now);
                    const expired = a.expiresAt && a.expiresAt <= now;
                    const status = !a.publishedAt ? "Draft" : expired ? "Expired" : "Live";
                    return (
                      <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                        <span className={cn("size-2.5 shrink-0 rounded-full", DOT[a.tone] ?? DOT.info)} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {a.pinned && <span className="mr-2 rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] text-white uppercase">Pinned</span>}
                            {a.title}
                          </p>
                          <p className="truncate text-sm text-ink-muted">{plain(a.body)}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                            {a.author ?? "Unknown"} · {a.audience === "staff" ? "Staff only" : "Everyone"} · {a.publishedAt ? `published ${WHEN.format(a.publishedAt)}` : `created ${WHEN.format(a.createdAt)}`}
                          </p>
                        </div>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", live ? "bg-g-green-pastel text-g-green-text" : "bg-off-white text-ink-muted")}>{status}</span>
                        <div className="flex gap-1">
                          {a.publishedAt ? (
                            <ActionButton run={publishAnnouncementAction.bind(null, a.id, false)}>Unpublish</ActionButton>
                          ) : (
                            <ActionButton run={publishAnnouncementAction.bind(null, a.id, true)} tone="primary">
                              Publish
                            </ActionButton>
                          )}
                          <ActionButton run={deleteAnnouncementAction.bind(null, a.id)} tone="danger" confirmText={`Delete "${a.title}"? This can't be undone.`}>
                            Delete
                          </ActionButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        );
      }}
    </StaffGate>
  );
}
