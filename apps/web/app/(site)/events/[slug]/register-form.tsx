"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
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
}: {
  registerAction: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  form: FormQuestion[];
  full: boolean;
  waitlist: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(registerAction, null);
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
    return (
      <p role="status" className={`font-medium ${state.celebrate ? "pop-in text-lg" : ""}`}>
        {state.celebrate && <span aria-hidden="true">🎉 </span>}
        {state.message}
      </p>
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

      {state && !state.ok && (
        <p role="alert" className="text-sm font-medium text-g-red-text">
          {state.message}
        </p>
      )}

      <Button ref={submitRef} type="submit" className="w-full" disabled={pending} aria-disabled={pending}>
        {pending ? "Reserving your seat…" : full ? "Join the waitlist" : "Register"}
      </Button>
    </form>
  );
}
