"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormQuestion } from "@gdg/core/db/schema";
import { confetti } from "@gdg/ui/motion/confetti";
import { Button } from "@gdg/ui/ui/button";
import type { ActionState } from "@gdg/core/modules/registrations";

/** `registerAction` arrives as a prop (bound on the server), so no server code is bundled here. */
export function RegisterForm({
  registerAction,
  form,
  full,
  waitlist,
  confirmForm = false,
  after,
}: {
  registerAction: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  form: FormQuestion[];
  full: boolean;
  waitlist: boolean;
  /** The event has an interest form (step 1): ask people to confirm they filled it. The server checks it too. */
  confirmForm?: boolean;
  /** Shown under the success message: where to go next (the event page sends people to their dashboard). */
  after?: ReactNode;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(registerAction, null);
  const [formDone, setFormDone] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const burstFrom = useRef<{ x: number; y: number } | null>(null);

  // Celebrate a fresh confirmed seat (not a waitlist place or a repeat). Runs once per result.
  const celebrate = state?.ok && state.celebrate;
  useEffect(() => {
    if (!celebrate) return;
    const at = burstFrom.current;
    confetti(at ? { x: at.x, y: at.y } : {});
  }, [celebrate]);

  if (state?.ok) {
    const message = (
      <p role="status" className={`font-medium ${state.celebrate ? "pop-in text-lg" : ""}`}>
        {state.celebrate && <span aria-hidden="true">🎉 </span>}
        {state.message}
      </p>
    );
    return after ? (
      <div>
        {message}
        {after}
      </div>
    ) : (
      message
    );
  }
  if (full && !waitlist) return <p className="font-medium">This event is full.</p>;

  return (
    <form
      // onSubmit (not action=) so a validation error doesn't wipe the answers people typed.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const r = submitRef.current?.getBoundingClientRect();
        burstFrom.current = r ? { x: r.left + r.width / 2, y: r.top } : null;
        startTransition(() => action(fd));
      }}
      className="space-y-4"
      noValidate
    >
      {form.map((q) => {
        const id = `q-${q.id}`;
        const error = state && !state.ok ? state.fieldErrors?.[q.id] : undefined;
        const describedBy = error ? `${id}-error` : undefined;
        return (
          <div key={q.id}>
            {q.type === "checkbox" ? (
              <label className="flex items-start gap-2">
                <input id={id} name={`q:${q.id}`} type="checkbox" required={q.required} aria-describedby={describedBy} className="mt-1 size-5" />
                <span>{q.label}{q.required && " *"}</span>
              </label>
            ) : (
              <>
                <label htmlFor={id} className="block font-medium">
                  {q.label}
                  {q.required && " *"}
                </label>
                {q.type === "select" ? (
                  <select id={id} name={`q:${q.id}`} required={q.required} aria-describedby={describedBy} className="mt-1 w-full rounded-xl border-2 border-ink px-3 py-2">
                    <option value="">Choose…</option>
                    {q.options?.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : q.type === "textarea" ? (
                  <textarea id={id} name={`q:${q.id}`} required={q.required} aria-describedby={describedBy} rows={3} className="mt-1 w-full rounded-xl border-2 border-ink px-3 py-2" />
                ) : (
                  <input id={id} name={`q:${q.id}`} type={q.type === "url" ? "url" : "text"} required={q.required} aria-describedby={describedBy} className="mt-1 w-full rounded-xl border-2 border-ink px-3 py-2" />
                )}
              </>
            )}
            {error && (
              <p id={`${id}-error`} className="mt-1 text-sm text-g-red-text">
                {error}
              </p>
            )}
          </div>
        );
      })}

      {confirmForm && (
        <label className="flex items-start gap-2 rounded-xl border-2 border-dashed border-ink/40 p-3">
          <input
            name="formDone"
            type="checkbox"
            checked={formDone}
            onChange={(e) => setFormDone(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-ink"
          />
          <span className="text-sm">I&apos;ve filled the Google Form (step 1).</span>
        </label>
      )}

      {state && !state.ok && (
        <p role="alert" className="text-sm font-medium text-g-red-text">
          {state.message}
        </p>
      )}

      <Button ref={submitRef} type="submit" className="w-full" disabled={pending || (confirmForm && !formDone)} aria-disabled={pending || (confirmForm && !formDone)}>
        {pending ? "Reserving your seat…" : full ? "Join the waitlist" : "Register"}
      </Button>
    </form>
  );
}
