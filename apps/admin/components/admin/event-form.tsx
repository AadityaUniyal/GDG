"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@gdg/ui/ui/button";
import type { AdminActionState } from "@gdg/core/modules/events";

export type EventFormValues = {
  title: string;
  slug: string;
  summary: string;
  bodyMd: string;
  kind: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  isOnline: boolean;
  meetingUrl: string;
  externalUrl: string;
  capacity: string;
  waitlistEnabled: boolean;
  registrationOpensAt: string;
  registrationClosesAt: string;
  level: string;
  topics: string;
  prepMd: string;
};

export const emptyEventValues: EventFormValues = {
  title: "",
  slug: "",
  summary: "",
  bodyMd: "",
  kind: "workshop",
  startsAt: "",
  endsAt: "",
  venue: "",
  isOnline: false,
  meetingUrl: "",
  externalUrl: "",
  capacity: "",
  waitlistEnabled: true,
  registrationOpensAt: "",
  registrationClosesAt: "",
  level: "",
  topics: "",
  prepMd: "",
};

const KINDS = [
  ["workshop", "Workshop"],
  ["talk", "Talk"],
  ["hackathon", "Hackathon"],
  ["study_jam", "Study jam"],
  ["meetup", "Meetup"],
  ["social", "Social"],
  ["devfest", "DevFest"],
] as const;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const input = "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2";

function Err({ errors, name }: { errors: Record<string, string>; name: string }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1 text-sm text-g-red-text">
      {errors[name]}
    </p>
  ) : null;
}

/** `action` arrives bound from a server component, so no server code ships to the browser. */
export function EventForm({
  action,
  defaults,
  submitLabel,
  slugLocked = false,
}: {
  action: (prev: AdminActionState, fd: FormData) => Promise<AdminActionState>;
  defaults: EventFormValues;
  submitLabel: string;
  slugLocked?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AdminActionState, FormData>(action, null);
  const [title, setTitle] = useState(defaults.title);
  const [slug, setSlug] = useState(defaults.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(defaults.slug));
  const [summary, setSummary] = useState(defaults.summary);
  const [online, setOnline] = useState(defaults.isOnline);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  const aria = (name: string) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});

  return (
    <form
      // Submitting via onSubmit (not action=) stops React 19 resetting the fields when the server returns errors.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      // Two columns only from xl: at lg the 256px rail leaves the side-by-side fieldsets too narrow for datetime-local inputs.
      className="grid gap-6 xl:grid-cols-2"
      noValidate
    >
      <fieldset className="space-y-4 rounded-[var(--radius-tile)] border-2 border-ink p-5 xl:col-span-2">
        <legend className="px-2 font-mono text-sm uppercase">Basics</legend>
        <div>
          <label htmlFor="title" className="font-medium">Title *</label>
          <input
            id="title"
            name="title"
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched && !slugLocked) setSlug(slugify(e.target.value));
            }}
            className={input}
            {...aria("title")}
          />
          <Err errors={errors} name="title" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="slug" className="font-medium">URL *</label>
            <div className="mt-1 flex items-center rounded-xl border-2 border-ink bg-white pl-3">
              <span className="font-mono text-sm text-ink-muted">/events/</span>
              <input
                id="slug"
                name="slug"
                required
                readOnly={slugLocked}
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                className="w-full rounded-r-xl px-1 py-2 font-mono text-sm read-only:bg-off-white"
                {...aria("slug")}
              />
            </div>
            {slugLocked && <p className="mt-1 text-xs text-ink-muted">Locked because the event is published and links may be shared.</p>}
            <Err errors={errors} name="slug" />
          </div>
          <div>
            <label htmlFor="kind" className="font-medium">Kind *</label>
            <select id="kind" name="kind" defaultValue={defaults.kind} className={input}>
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="summary" className="font-medium">One-line summary *</label>
          <input id="summary" name="summary" required maxLength={280} value={summary} onChange={(e) => setSummary(e.target.value)} className={input} {...aria("summary")} />
          <p className="mt-1 text-right text-xs text-ink-muted tabular-nums">{summary.length}/280</p>
          <Err errors={errors} name="summary" />
        </div>
        <div>
          <label htmlFor="bodyMd" className="font-medium">Description</label>
          <textarea id="bodyMd" name="bodyMd" rows={8} defaultValue={defaults.bodyMd} className={input} placeholder={"What will people learn or build?\n\nWho is it for? What should they bring?"} />
          <p className="mt-1 text-xs text-ink-muted">Plain text. Blank lines start new paragraphs.</p>
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-[var(--radius-tile)] border-2 border-ink p-5 xl:col-span-2">
        <legend className="px-2 font-mono text-sm uppercase">For attendees</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="level" className="font-medium">Level</label>
            <select id="level" name="level" defaultValue={defaults.level} className={input}>
              <option value="">Everyone welcome</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label htmlFor="topics" className="font-medium">Topics</label>
            <input id="topics" name="topics" defaultValue={defaults.topics} placeholder="Flutter, Firebase" className={input} {...aria("topics")} />
            <p className="mt-1 text-xs text-ink-muted">Comma-separated, up to 6. Used by the filters on the events page.</p>
            <Err errors={errors} name="topics" />
          </div>
        </div>
        <div>
          <label htmlFor="prepMd" className="font-medium">Before you come</label>
          <textarea
            id="prepMd"
            name="prepMd"
            rows={4}
            defaultValue={defaults.prepMd}
            className={input}
            placeholder={"Install Flutter and run flutter doctor\nBring a laptop and charger\nSign in to your Google account"}
            {...aria("prepMd")}
          />
          <p className="mt-1 text-xs text-ink-muted">One item per line. Shown as a checklist on the event page and in the reminder email.</p>
          <Err errors={errors} name="prepMd" />
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-[var(--radius-tile)] border-2 border-ink p-5">
        <legend className="px-2 font-mono text-sm uppercase">When &amp; where (IST)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="startsAt" className="font-medium">Starts *</label>
            <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={defaults.startsAt} className={input} {...aria("startsAt")} />
            <Err errors={errors} name="startsAt" />
          </div>
          <div>
            <label htmlFor="endsAt" className="font-medium">Ends *</label>
            <input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={defaults.endsAt} className={input} {...aria("endsAt")} />
            <Err errors={errors} name="endsAt" />
          </div>
        </div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" name="isOnline" checked={online} onChange={(e) => setOnline(e.target.checked)} className="size-5" />
          Online event
        </label>
        <div>
          <label htmlFor="venue" className="font-medium">Venue {online ? "" : "*"}</label>
          <input id="venue" name="venue" defaultValue={defaults.venue} placeholder="e.g. CSIT Block, Lab 3" className={input} {...aria("venue")} />
          <Err errors={errors} name="venue" />
        </div>
        <div>
          <label htmlFor="meetingUrl" className="font-medium">Meeting link {online ? "*" : ""}</label>
          <input id="meetingUrl" name="meetingUrl" type="url" defaultValue={defaults.meetingUrl} placeholder="https://meet.google.com/…" className={input} {...aria("meetingUrl")} />
          <p className="mt-1 text-xs text-ink-muted">Only confirmed registrants see this.</p>
          <Err errors={errors} name="meetingUrl" />
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-[var(--radius-tile)] border-2 border-ink p-5">
        <legend className="px-2 font-mono text-sm uppercase">Registration</legend>
        <div>
          <label htmlFor="capacity" className="font-medium">Seats</label>
          <input id="capacity" name="capacity" type="number" min={1} inputMode="numeric" defaultValue={defaults.capacity} placeholder="Leave empty for unlimited" className={input} {...aria("capacity")} />
          <Err errors={errors} name="capacity" />
        </div>
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" name="waitlistEnabled" defaultChecked={defaults.waitlistEnabled} className="size-5" />
          Waitlist when full (people move up automatically when someone cancels)
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="registrationOpensAt" className="font-medium">Opens</label>
            <input id="registrationOpensAt" name="registrationOpensAt" type="datetime-local" defaultValue={defaults.registrationOpensAt} className={input} />
            <p className="mt-1 text-xs text-ink-muted">Empty = opens when you click “Open registration”.</p>
          </div>
          <div>
            <label htmlFor="registrationClosesAt" className="font-medium">Closes</label>
            <input id="registrationClosesAt" name="registrationClosesAt" type="datetime-local" defaultValue={defaults.registrationClosesAt} className={input} {...aria("registrationClosesAt")} />
            <Err errors={errors} name="registrationClosesAt" />
          </div>
        </div>
        <div>
          <label htmlFor="externalUrl" className="font-medium">GDG community page (optional)</label>
          <input id="externalUrl" name="externalUrl" type="url" defaultValue={defaults.externalUrl} placeholder="https://gdg.community.dev/events/…" className={input} {...aria("externalUrl")} />
          <Err errors={errors} name="externalUrl" />
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 xl:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
        <p role="status" aria-live="polite" className={`font-medium ${state && !state.ok ? "text-g-red-text" : "text-g-green-text"}`}>
          {state?.message}
        </p>
        {state && !state.ok && state.details && (
          <ul className="w-full list-disc pl-6 text-sm text-g-red-text">
            {state.details.map((d) => <li key={d}>{d}</li>)}
          </ul>
        )}
      </div>
    </form>
  );
}
