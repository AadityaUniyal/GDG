import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listProjectsForStaff, setProjectHiddenAction } from "@gdg/core/modules/projects";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { StaffGate } from "@/components/admin/staff-gate";
import { ActionButton } from "@/components/console/action-button";
import { ConsoleHeader } from "@/components/console/header";

export const metadata: Metadata = { title: "Projects" };

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function ProjectsModerationPage() {
  return (
    <>
      <ConsoleHeader
        eyebrow="Community"
        title="Projects"
        description="What members added to the public showcase. Hide anything that breaks the code of conduct; the member still sees it, marked as hidden."
      />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  await connection();
  return (
    <StaffGate permission="events:manage" next="/admin/projects">
      {async () => {
        const rows = await listProjectsForStaff(db);
        if (rows.length === 0) {
          return (
            <div className="mt-8">
              <EmptyState title="No projects yet">Members add projects from GDG Pass. They appear here as soon as they do.</EmptyState>
            </div>
          );
        }
        return (
          <ul className="mt-8 divide-y divide-ink/10 console-card rounded-2xl border border-ink/10 bg-white">
            {rows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {p.title}{" "}
                    <span className="font-normal text-ink-muted">
                      by {p.ownerName} · {DATE.format(p.createdAt)}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">{p.summary}</p>
                  <p className="mt-2 flex flex-wrap gap-3 text-sm">
                    {p.repoUrl && (
                      <a href={p.repoUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">
                        Code
                      </a>
                    )}
                    {p.demoUrl && (
                      <a href={p.demoUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">
                        Demo
                      </a>
                    )}
                    {p.eventTitle && <span className="text-ink-muted">Built at {p.eventTitle}</span>}
                  </p>
                </div>
                <span className="rounded-full border border-ink/15 px-2.5 py-0.5 font-mono text-xs uppercase">
                  {p.hiddenAt ? "Hidden" : p.isPublished ? "Public" : "Private"}
                </span>
                {p.hiddenAt ? (
                  <ActionButton run={setProjectHiddenAction.bind(null, p.id, false)}>Show again</ActionButton>
                ) : (
                  <ActionButton run={setProjectHiddenAction.bind(null, p.id, true)} tone="danger" confirmText={`Hide "${p.title}" from the public showcase?`}>
                    Hide
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        );
      }}
    </StaffGate>
  );
}
