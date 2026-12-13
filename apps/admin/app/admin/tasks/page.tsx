import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import type { TaskStatus } from "@gdg/core/db/schema";
import { can } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { listAdminEvents } from "@gdg/core/modules/events";
import { createTaskAction, deleteTaskAction, listAssignees, listBoard, moveTaskAction } from "@gdg/core/modules/tasks";
import { cn } from "@gdg/ui/ui/cn";
import { StaffGate } from "@/components/admin/staff-gate";
import { ActionButton } from "@/components/console/action-button";
import { ConsoleHeader } from "@/components/console/header";
import { CIcon } from "@/components/console/icons";
import { NewTaskForm } from "./new-task";

export const metadata: Metadata = { title: "Tasks" };

const COLUMNS: { status: TaskStatus; title: string; dot: string }[] = [
  { status: "todo", title: "To do", dot: "bg-g-blue" },
  { status: "doing", title: "In progress", dot: "bg-g-yellow" },
  { status: "done", title: "Done", dot: "bg-g-green" },
];
const PRIORITY: Record<number, { label: string; cls: string }> = {
  1: { label: "High", cls: "bg-g-red-pastel text-g-red-text" },
  2: { label: "Normal", cls: "bg-off-white text-ink-muted" },
  3: { label: "Low", cls: "bg-off-white text-ink-muted" },
};
const DUE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function TasksPage() {
  return (
    <>
      <ConsoleHeader eyebrow="Run events" title="Tasks" description="Everything the team has to get done. Pick up an unassigned card and it becomes yours." />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  await connection();
  return (
    <StaffGate permission="admin:access" next="/admin/tasks">
      {async (viewer) => {
        const canManage = can(viewer.roles, "tasks:manage");
        const now = new Date();
        const [tasks, assignees, events] = await Promise.all([listBoard(db), canManage ? listAssignees(db) : [], canManage ? listAdminEvents(db) : []]);
        return (
          <div className="mt-8 space-y-6">
            {canManage && <NewTaskForm action={createTaskAction} assignees={assignees} events={events.filter((e) => e.endsAt >= now).map((e) => ({ id: e.id, title: e.title }))} />}
            <div className="grid gap-4 lg:grid-cols-3">
              {COLUMNS.map((col, ci) => {
                const cards = tasks.filter((t) => t.status === col.status);
                return (
                  <section key={col.status} aria-labelledby={`col-${col.status}`} className="rounded-2xl bg-ink/[0.035] p-3">
                    <h2 id={`col-${col.status}`} className="flex items-center gap-2 px-1 pb-2 text-sm font-medium">
                      <span className={cn("size-2 rounded-full", col.dot)} aria-hidden="true" />
                      {col.title}
                      <span className="ml-auto font-mono text-xs text-ink-muted">{cards.length}</span>
                    </h2>
                    <ul className="space-y-2">
                      {cards.length === 0 && <li className="rounded-xl border border-dashed border-ink/15 p-4 text-center text-sm text-ink-muted">Nothing here</li>}
                      {cards.map((t) => {
                        const mine = t.assigneeId === viewer.user.id;
                        const canMove = canManage || !t.assigneeId || mine;
                        const overdue = t.dueAt && t.dueAt < now && t.status !== "done";
                        const prev = COLUMNS[ci - 1];
                        const next = COLUMNS[ci + 1];
                        return (
                          <li key={t.id} className="rounded-xl border border-ink/10 bg-white p-3 shadow-[0_1px_0_rgb(0_0_0/0.04)]">
                            <div className="flex items-start gap-2">
                              <p className={cn("flex-1 text-sm font-medium", t.status === "done" && "text-ink-muted line-through")}>{t.title}</p>
                              <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium uppercase", PRIORITY[t.priority]?.cls)}>{PRIORITY[t.priority]?.label}</span>
                            </div>
                            {t.notes && <p className="mt-1 text-xs text-ink-muted">{t.notes}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-ink-muted">
                              <span>{t.assignee ? (mine ? "You" : t.assignee) : "Unassigned"}</span>
                              {t.eventTitle && <span className="truncate">· {t.eventTitle}</span>}
                              {t.dueAt && <span className={cn(overdue && "font-medium text-g-red-text")}>· due {DUE.format(t.dueAt)}{overdue && " (overdue)"}</span>}
                            </div>
                            {canMove && (
                              <div className="mt-2 flex items-center gap-1 border-t border-ink/5 pt-2">
                                {prev && (
                                  <ActionButton run={moveTaskAction.bind(null, t.id, prev.status)} className="min-h-8 px-2">
                                    ← {prev.title}
                                  </ActionButton>
                                )}
                                {next && (
                                  <ActionButton run={moveTaskAction.bind(null, t.id, next.status)} className="min-h-8 px-2" tone={next.status === "done" ? "primary" : "default"}>
                                    {next.status === "doing" && !t.assigneeId ? "Pick up" : next.title} →
                                  </ActionButton>
                                )}
                                {canManage && (
                                  <ActionButton run={deleteTaskAction.bind(null, t.id)} tone="danger" confirmText={`Delete "${t.title}"?`} className="ml-auto min-h-8 px-2">
                                    <CIcon name="trash" size={14} />
                                    <span className="sr-only">Delete</span>
                                  </ActionButton>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
            <p className="text-xs text-ink-muted">Done cards drop off after 14 days. Every move is in the audit log.</p>
          </div>
        );
      }}
    </StaffGate>
  );
}
