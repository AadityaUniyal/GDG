"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@gdg/ui/ui/button";
import { cn } from "@gdg/ui/ui/cn";
import type { HubActionState } from "@gdg/core/modules/hub";

const field =
  "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2 transition-shadow duration-150 placeholder:text-ink-muted focus:shadow-[4px_4px_0_0_var(--color-g-green)]";

/** Submit or resubmit a task. Keeps what was typed when the server says no. */
export function SubmitForm({
  submit,
  acceptsLink,
  acceptsText,
  pr,
  defaults,
  label,
}: {
  submit: (prev: HubActionState, fd: FormData) => Promise<HubActionState>;
  acceptsLink: boolean;
  acceptsText: boolean;
  /** "owner/repo" when the link must be a pull request there; "" for any repo; null when not a PR task. */
  pr: string | null;
  defaults: { url: string; text: string };
  label: string;
}) {
  const [state, action, pending] = useActionState(submit, null);
  return (
    <form
      method="post"
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      {acceptsLink && (
        <div>
          <label htmlFor="sub-url" className="text-sm font-medium">
            {pr !== null ? "Link to your pull request" : "Link to your work"}
          </label>
          <input
            id="sub-url"
            name="url"
            type="url"
            inputMode="url"
            defaultValue={defaults.url}
            placeholder={pr ? `https://github.com/${pr}/pull/…` : pr === "" ? "https://github.com/owner/repo/pull/…" : "https://…"}
            className={cn(field, "font-mono text-sm")}
          />
        </div>
      )}
      {acceptsText && (
        <div>
          <label htmlFor="sub-text" className="text-sm font-medium">Your answer</label>
          <textarea id="sub-text" name="text" rows={6} maxLength={5000} defaultValue={defaults.text} className={field} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="pop" className="bg-g-green" disabled={pending}>
          {pending ? "Sending…" : label}
        </Button>
        <p role="status" aria-live="polite" className={cn("text-sm font-medium", state?.ok === false ? "text-g-red-text" : "text-g-green-text")}>
          {state?.message}
        </p>
      </div>
    </form>
  );
}
