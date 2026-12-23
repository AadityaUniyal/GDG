import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { createOpeningAction, deleteOpeningAction, listAllOpenings, setOpeningOpenAction } from "@gdg/core/modules/members";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { StaffGate } from "@/components/admin/staff-gate";
import { ActionButton } from "@/components/console/action-button";
import { ConsoleHeader } from "@/components/console/header";
import { OpeningForm } from "./opening-form";

export const metadata: Metadata = { title: "Team openings" };

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function OpeningsPage() {
  return (
    <>
      <ConsoleHeader
        eyebrow="Team"
        title="Openings"
        description="Roles you're recruiting for. Open ones show in the “Want in?” section of the public Team page until you close them or they pass their closing time."
      />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Openings />
      </Suspense>
    </>
  );
}

async function Openings() {
  await connection();
  return (
    <StaffGate permission="roles:manage" next="/admin/openings">
      {async () => {
        const now = new Date();
        const rows = await listAllOpenings(db);
        return (
          <div className="mt-8 space-y-8">
            <OpeningForm action={createOpeningAction} />
            {rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink/15 bg-white">
                <EmptyState compact title="No roles posted">When there are none, the Team page shows the usual “come to an event first” invitation.</EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-ink/5 overflow-hidden console-card rounded-2xl border border-ink/10 bg-white">
                {rows.map((o) => {
                  const expired = o.closesAt && o.closesAt <= now;
                  const status = !o.isOpen ? "Closed" : expired ? "Past closing" : "Open";
                  return (
                    <li key={o.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {o.title} <span className="font-normal text-ink-muted">· {o.domain}</span>
                        </p>
                        <p className="mt-1 text-sm text-ink-muted">{o.description}</p>
                        <p className="mt-1 text-xs text-ink-muted">
                          {o.applyUrl ? "Has an application link" : "No link: “talk to us”"}
                          {o.closesAt ? ` · closes ${DATE.format(o.closesAt)}` : ""}
                        </p>
                      </div>
                      <span className="rounded-full border border-ink/15 px-2.5 py-0.5 font-mono text-xs uppercase">{status}</span>
                      {o.isOpen ? (
                        <ActionButton run={setOpeningOpenAction.bind(null, o.id, false)}>Close</ActionButton>
                      ) : (
                        <ActionButton run={setOpeningOpenAction.bind(null, o.id, true)}>Reopen</ActionButton>
                      )}
                      <ActionButton run={deleteOpeningAction.bind(null, o.id)} tone="danger" confirmText={`Delete "${o.title}"? This can't be undone.`}>
                        Delete
                      </ActionButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      }}
    </StaffGate>
  );
}
