"use client";

import { useActionState, useRef, useState } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { RichText } from "@gdg/ui/buddy/rich-text";
import { cn } from "@gdg/ui/ui/cn";

const TONES = [
  { value: "info", label: "Info", cls: "bg-g-blue-pastel" },
  { value: "celebrate", label: "Celebrate", cls: "bg-g-green-pastel" },
  { value: "urgent", label: "Urgent", cls: "bg-g-red-pastel" },
] as const;

/** Write an announcement and see exactly how it will look in GDG Pass before it goes out. */
export function Composer({ action }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tone, setTone] = useState<(typeof TONES)[number]["value"]>("info");
  const [pinned, setPinned] = useState(false);
  const [audience, setAudience] = useState("everyone");
  const form = useRef<HTMLFormElement>(null);

  // Clear the fields once per successful post. Adjusting state during render (not in an effect) avoids a second pass.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) {
      setTitle("");
      setBody("");
      setPinned(false);
    }
  }

  const err = (k: string) => state?.fieldErrors?.[k];
  const toneCls = TONES.find((t) => t.value === tone)?.cls;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <form ref={form} action={formAction} className="space-y-4 console-card rounded-2xl border border-ink/10 bg-white p-5" noValidate>
        <div>
          <label htmlFor="a-title" className="text-sm font-medium">Title</label>
          <input id="a-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1 min-h-11 w-full rounded-xl border border-ink/20 px-3 focus:border-ink" aria-invalid={Boolean(err("title"))} />
          {err("title") && <p className="mt-1 text-sm text-g-red-text">{err("title")}</p>}
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="a-body" className="text-sm font-medium">Message</label>
            <span className="text-xs text-ink-muted">**bold**, [links](/events) · {body.length}/2000</span>
          </div>
          <textarea id="a-body" name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={2000} className="mt-1 w-full rounded-xl border border-ink/20 px-3 py-2 focus:border-ink" aria-invalid={Boolean(err("body"))} />
          {err("body") && <p className="mt-1 text-sm text-g-red-text">{err("body")}</p>}
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Tone</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {TONES.map((t) => (
              <label key={t.value} className={cn("cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium", tone === t.value ? "border-ink " + t.cls : "border-ink/15 bg-white")}>
                <input type="radio" name="tone" value={t.value} checked={tone === t.value} onChange={() => setTone(t.value)} className="sr-only" />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="a-aud" className="text-sm font-medium">Who sees it</label>
            <select id="a-aud" name="audience" value={audience} onChange={(e) => setAudience(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-ink/20 bg-white px-3">
              <option value="everyone">Every member</option>
              <option value="staff">Staff only</option>
            </select>
          </div>
          <div>
            <label htmlFor="a-exp" className="text-sm font-medium">Hide after (optional)</label>
            <input id="a-exp" name="expiresAt" type="datetime-local" className="mt-1 min-h-11 w-full rounded-xl border border-ink/20 px-3" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="pinned" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="size-4 accent-ink" /> Pin to the top
        </label>
        <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-4">
          <button type="submit" name="intent" value="publish" disabled={pending} className="min-h-10 rounded-lg bg-ink px-4 text-sm font-medium text-white disabled:opacity-50">
            {pending ? "Saving…" : "Publish now"}
          </button>
          <button type="submit" name="intent" value="draft" disabled={pending} className="min-h-10 rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium disabled:opacity-50">
            Save draft
          </button>
          <p role="status" aria-live="polite" className={cn("text-sm font-medium", state?.ok ? "text-g-green-text" : "text-g-red-text")}>
            {state?.message}
          </p>
        </div>
      </form>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-ink-muted uppercase">Preview in GDG Pass</p>
        <div className="mt-2 rounded-[2rem] border-2 border-ink bg-off-white p-4">
          <div className={cn("rounded-2xl border-2 border-ink p-4", toneCls)}>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
              {pinned && <span className="rounded-full bg-ink px-2 py-0.5 text-white">Pinned</span>}
              {audience === "staff" && <span className="rounded-full border-2 border-ink px-2">Staff</span>}
              <span>Today</span>
            </div>
            <p className="mt-1 font-medium">{title || "Your title"}</p>
            <div className="mt-1 text-sm leading-relaxed [&_a]:underline">{body ? <RichText text={body} /> : <span className="text-ink-muted">Your message…</span>}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
