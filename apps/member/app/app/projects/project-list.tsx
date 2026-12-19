"use client";

import { startTransition, useOptimistic, useState } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { Icon } from "@/components/icons";
import { ProjectForm, type ProjectValues } from "./project-form";

type Project = ProjectValues & { id: string; eventTitle: string | null; hidden: boolean };

/** The member's projects, each editable in place. Server actions arrive bound from the page. */
export function ProjectList({
  projects,
  events,
  save,
  remove,
}: {
  projects: Project[];
  events: { id: string; title: string }[];
  save: Record<string, (prev: ActionState, fd: FormData) => Promise<ActionState>>;
  remove: (id: string) => Promise<ActionState>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  // A failed delete: the optimistic removal rolls back, so say why the card came back.
  const [deleteError, setDeleteError] = useState<{ id: string; message: string } | null>(null);
  const [shown, drop] = useOptimistic(projects, (list, id: string) => list.filter((p) => p.id !== id));

  return (
    <ul className="stagger grid gap-4 lg:grid-cols-2">
      {shown.map((p) => (
        <li key={p.id} className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-hard">
          {editing === p.id ? (
            <ProjectForm action={save[p.id]} initial={p} events={events} submitLabel="Save" onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="text-xl font-medium">{p.title}</h3>
                <span className="rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase">
                  {p.hidden ? "Hidden by organisers" : p.isPublished ? "In showcase" : "Private"}
                </span>
              </div>
              {p.eventTitle && <p className="mt-1 font-mono text-xs text-ink-muted uppercase">Built at {p.eventTitle}</p>}
              <p className="mt-2 text-ink-muted">{p.summary}</p>
              {p.tech && (
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Built with">
                  {p.tech.split(", ").map((t) => (
                    <li key={t} className="rounded-full bg-g-green-pastel px-2.5 py-0.5 text-xs">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {p.repoUrl && (
                  <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium">
                    Code <Icon name="arrow" size={14} />
                  </a>
                )}
                {p.demoUrl && (
                  <a href={p.demoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium">
                    Demo <Icon name="arrow" size={14} />
                  </a>
                )}
                <span className="ml-auto flex gap-1">
                  <button type="button" onClick={() => setEditing(p.id)} className="rounded-full px-3 py-1 text-sm font-medium hover:bg-off-white">
                    Edit<span className="sr-only"> {p.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`Delete "${p.title}"? This can't be undone.`)) return;
                      setDeleteError(null);
                      startTransition(async () => {
                        drop(p.id);
                        const res = await remove(p.id).catch(() => null);
                        if (!res?.ok) setDeleteError({ id: p.id, message: res?.message ?? "Couldn't delete it. Try again." });
                      });
                    }}
                    className="rounded-full px-3 py-1 text-sm font-medium text-g-red-text hover:bg-g-red-pastel"
                  >
                    Delete<span className="sr-only"> {p.title}</span>
                  </button>
                </span>
              </div>
              {deleteError?.id === p.id && (
                <p role="alert" className="mt-2 text-sm font-medium text-g-red-text">
                  {deleteError.message}
                </p>
              )}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
