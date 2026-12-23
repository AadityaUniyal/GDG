"use client";

import { useState, useTransition } from "react";
import type { FormQuestion } from "@gdg/core/db/schema";
import { Button } from "@gdg/ui/ui/button";
import type { AdminActionState } from "@gdg/core/modules/events";

const TYPES: { value: FormQuestion["type"]; label: string }[] = [
  { value: "text", label: "Short text" },
  { value: "textarea", label: "Long text" },
  { value: "select", label: "Dropdown" },
  { value: "checkbox", label: "Checkbox (yes/no)" },
  { value: "url", label: "Link (URL)" },
];

const TEMPLATES: FormQuestion[] = [
  { id: "year", label: "Year of study", type: "select", required: true, options: ["1st", "2nd", "3rd", "4th", "Postgraduate"] },
  { id: "branch", label: "Branch / programme", type: "text", required: true },
  { id: "github", label: "GitHub profile", type: "url", required: false },
  { id: "laptop", label: "I will bring a laptop", type: "checkbox", required: false },
  { id: "coc", label: "I agree to the GDG Code of Conduct", type: "checkbox", required: true },
];

type Draft = FormQuestion & { optionsText: string };

const toDraft = (q: FormQuestion): Draft => ({ ...q, optionsText: (q.options ?? []).join("\n") });

function newId(label: string, taken: Set<string>) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30) || "q";
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}_${i}`;
  return id;
}

const input = "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2";

export function FormBuilder({
  initial,
  save,
  registrations,
}: {
  initial: FormQuestion[];
  save: (json: string) => Promise<AdminActionState>;
  registrations: number;
}) {
  const [qs, setQs] = useState<Draft[]>(initial.map(toDraft));
  const [state, setState] = useState<AdminActionState>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const update = (i: number, patch: Partial<Draft>) => {
    setQs((prev) => prev.map((q, j) => (j === i ? { ...q, ...patch } : q)));
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) => {
    setQs((prev) => {
      const next = [...prev];
      const j = i + d;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDirty(true);
  };
  const add = (q?: FormQuestion) => {
    setQs((prev) => {
      const taken = new Set(prev.map((p) => p.id));
      if (q && taken.has(q.id)) return prev;
      const base = q ?? { id: "", label: "New question", type: "text" as const, required: false };
      return [...prev, toDraft({ ...base, id: q ? q.id : newId(`question ${prev.length + 1}`, taken) })];
    });
    setDirty(true);
  };

  const onSave = () =>
    start(async () => {
      const payload: FormQuestion[] = qs.map(({ optionsText, ...q }) =>
        q.type === "select"
          ? { ...q, options: optionsText.split("\n").map((o) => o.trim()).filter(Boolean) }
          : { id: q.id, label: q.label, type: q.type, required: q.required },
      );
      const res = await save(JSON.stringify(payload));
      setState(res);
      if (res?.ok) setDirty(false);
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <div>
        {registrations > 0 && (
          <p className="mb-4 rounded-xl bg-g-yellow-pastel p-4 text-sm">
            {registrations} people have already registered. New questions apply to new registrations only, and removing a
            question hides its answers from the export.
          </p>
        )}
        <p className="mb-4 text-sm text-ink-muted">Name, email and photo come from the sign-in account, so don&apos;t ask for them.</p>
        <ol className="space-y-4">
          {qs.map((q, i) => (
            <li key={q.id} className="console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-ink-muted">Q{i + 1} · id: {q.id}</span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move question ${i + 1} up`} className="size-11 rounded-full hover:bg-off-white disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === qs.length - 1} aria-label={`Move question ${i + 1} down`} className="size-11 rounded-full hover:bg-off-white disabled:opacity-30">↓</button>
                  <button
                    type="button"
                    onClick={() => {
                      setQs((prev) => prev.filter((_, j) => j !== i));
                      setDirty(true);
                    }}
                    aria-label={`Remove question ${i + 1}`}
                    className="size-11 rounded-full text-g-red-text hover:bg-g-red-pastel"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_12rem]">
                <div>
                  <label htmlFor={`label-${q.id}`} className="text-sm font-medium">Question</label>
                  <input id={`label-${q.id}`} value={q.label} onChange={(e) => update(i, { label: e.target.value })} className={input} />
                </div>
                <div>
                  <label htmlFor={`type-${q.id}`} className="text-sm font-medium">Answer type</label>
                  <select id={`type-${q.id}`} value={q.type} onChange={(e) => update(i, { type: e.target.value as FormQuestion["type"] })} className={input}>
                    {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </div>
              {q.type === "select" && (
                <div className="mt-3">
                  <label htmlFor={`opts-${q.id}`} className="text-sm font-medium">Options (one per line)</label>
                  <textarea id={`opts-${q.id}`} rows={4} value={q.optionsText} onChange={(e) => update(i, { optionsText: e.target.value })} className={input} />
                </div>
              )}
              <label className="mt-3 flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={q.required} onChange={(e) => update(i, { required: e.target.checked })} className="size-5" />
                Required
              </label>
            </li>
          ))}
        </ol>
        {qs.length === 0 && <p className="rounded-xl bg-off-white p-6 text-center">No questions: people register with one click.</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" onClick={() => add()}>+ Add question</Button>
          <Button type="button" onClick={onSave} disabled={pending || !dirty}>{pending ? "Saving…" : dirty ? "Save form" : "Saved"}</Button>
          <div role="status" aria-live="polite">
            {state && <p className={`font-medium ${state.ok ? "text-g-green-text" : "text-g-red-text"}`}>{state.message}</p>}
            {state && !state.ok && state.details && (
              <ul className="list-disc pl-6 text-sm text-g-red-text">{state.details.map((d) => <li key={d}>{d}</li>)}</ul>
            )}
          </div>
        </div>
      </div>

      <aside className="rounded-[var(--radius-tile)] bg-g-blue-pastel p-5">
        <h2 className="font-mono text-sm uppercase">Quick add</h2>
        <ul className="mt-3 space-y-2">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => add(t)}
                disabled={qs.some((q) => q.id === t.id)}
                className="w-full rounded-xl border-2 border-ink bg-white px-3 py-2 text-left text-sm font-medium disabled:opacity-40"
              >
                + {t.label}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
