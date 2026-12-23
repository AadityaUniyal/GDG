"use client";

import { startTransition, useActionState, useState } from "react";
import type { EventKind } from "@gdg/core/db/schema";
import { Button } from "@gdg/ui/ui/button";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { TabCard } from "@gdg/ui/ui/tab-card";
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

// Inputs get Launchpad's hard shadow in blue on focus (the global focus outline still shows too).
const input =
  "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2 transition-shadow duration-150 placeholder:text-ink-muted focus:shadow-[4px_4px_0_0_var(--color-g-blue)]";
const hint = "mt-1 text-xs text-ink-muted";
// A checkbox in its own tile, so the choice reads as a setting rather than fine print.
const toggle =
  "flex cursor-pointer items-start gap-3 rounded-xl border-2 border-ink bg-off-white p-3 font-medium transition-colors has-[:checked]:bg-g-green-pastel";

function Err({ errors, name }: { errors: Record<string, string>; name: string }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1 text-sm text-g-red-text">
      {errors[name]}
    </p>
  ) : null;
}

function Step({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="grid size-5 place-items-center rounded-full border-2 border-ink bg-white text-[0.65rem] font-bold">
      {n}
    </span>
  );
}

/** "2027-01-15T17:00" (IST wall time from datetime-local) -> "Fri, 15 Jan · 5:00 pm IST". */
function previewWhen(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00+05:30`);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
  return `${day} · ${time} IST`;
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
  // Only used by the live preview; the inputs themselves stay uncontrolled.
  const [kind, setKind] = useState(defaults.kind);
  const [startsAt, setStartsAt] = useState(defaults.startsAt);
  const [venue, setVenue] = useState(defaults.venue);
  const [capacity, setCapacity] = useState(defaults.capacity);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  const aria = (name: string) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});
  const when = previewWhen(startsAt);

  return (
    <form
      // Submitting via onSubmit (not action=) stops React 19 resetting the fields when the server returns errors.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      // The preview column only appears from xl: below that the 256px rail leaves too little room beside the form.
      className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start"
      noValidate
    >
      <div className="grid min-w-0 gap-8">
        <TabCard tab="Basics" role="learn" icon={<Step n={1} />}>
          <div className="space-y-5">
            <div>
              <label htmlFor="title" className="font-medium">Title *</label>
              <input
                id="title"
                name="title"
                required
                value={title}
                placeholder="e.g. Flutter Forward: build your first app"
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched && !slugLocked) setSlug(slugify(e.target.value));
                }}
                className={`${input} text-lg`}
                {...aria("title")}
              />
              <Err errors={errors} name="title" />
            </div>
            <fieldset>
              <legend className="font-medium">Kind *</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {KINDS.map(([v]) => (
                  <label key={v} className="cursor-pointer">
                    <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="peer sr-only" />
                    <KindChip
                      kind={v as EventKind}
                      className="transition-[translate,box-shadow,background-color] duration-150 peer-checked:-translate-y-0.5 peer-checked:shadow-[3px_3px_0_0_var(--color-ink)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-g-blue peer-[:not(:checked)]:bg-white hover:-translate-y-0.5"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="slug" className="font-medium">Page address *</label>
              <div className="mt-1 flex items-center rounded-xl border-2 border-ink bg-off-white pl-3 transition-shadow focus-within:shadow-[4px_4px_0_0_var(--color-g-blue)]">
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
                  className="w-full rounded-r-xl bg-white px-2 py-2 font-mono text-sm read-only:bg-off-white"
                  {...aria("slug")}
                />
              </div>
              <p className={hint}>
                {slugLocked ? "Locked because the event is published and links may be shared." : "Filled in from the title. This becomes the event's own page on the site."}
              </p>
              <Err errors={errors} name="slug" />
            </div>
            <div>
              <label htmlFor="summary" className="font-medium">One-line summary *</label>
              <input id="summary" name="summary" required maxLength={280} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What's in it for people, in one sentence" className={input} {...aria("summary")} />
              <p className={`${hint} text-right tabular-nums`}>{summary.length}/280</p>
              <Err errors={errors} name="summary" />
            </div>
            <div>
              <label htmlFor="bodyMd" className="font-medium">Description</label>
              <textarea id="bodyMd" name="bodyMd" rows={7} defaultValue={defaults.bodyMd} className={input} placeholder={"What will people learn or build?\n\nWho is it for? What should they bring?"} />
              <p className={hint}>Plain text. Blank lines start new paragraphs.</p>
            </div>
          </div>
        </TabCard>

        <TabCard tab="When & where (IST)" role="live" icon={<Step n={2} />}>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="startsAt" className="font-medium">Starts *</label>
                <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={defaults.startsAt} onChange={(e) => setStartsAt(e.target.value)} className={input} {...aria("startsAt")} />
                <Err errors={errors} name="startsAt" />
              </div>
              <div>
                <label htmlFor="endsAt" className="font-medium">Ends *</label>
                <input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={defaults.endsAt} className={input} {...aria("endsAt")} />
                <Err errors={errors} name="endsAt" />
              </div>
            </div>
            <label className={toggle}>
              <input type="checkbox" name="isOnline" checked={online} onChange={(e) => setOnline(e.target.checked)} className="mt-0.5 size-5 accent-ink" />
              <span>
                Online event
                <span className="block text-sm font-normal text-ink-muted">People join from a meeting link instead of a room.</span>
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="venue" className="font-medium">Venue {online ? "" : "*"}</label>
                <input id="venue" name="venue" defaultValue={defaults.venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. CSIT Block, Lab 3" className={input} {...aria("venue")} />
                <Err errors={errors} name="venue" />
              </div>
              <div>
                <label htmlFor="meetingUrl" className="font-medium">Meeting link {online ? "*" : ""}</label>
                <input id="meetingUrl" name="meetingUrl" type="url" defaultValue={defaults.meetingUrl} placeholder="https://meet.google.com/…" className={input} {...aria("meetingUrl")} />
                <p className={hint}>Only confirmed registrants see this.</p>
                <Err errors={errors} name="meetingUrl" />
              </div>
            </div>
          </div>
        </TabCard>

        <TabCard tab="Registration" role="celebrate" icon={<Step n={3} />}>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="capacity" className="font-medium">Seats</label>
                <input id="capacity" name="capacity" type="number" min={1} inputMode="numeric" defaultValue={defaults.capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="Empty = unlimited" className={input} {...aria("capacity")} />
                <Err errors={errors} name="capacity" />
              </div>
              <label className={`${toggle} self-end`}>
                <input type="checkbox" name="waitlistEnabled" defaultChecked={defaults.waitlistEnabled} className="mt-0.5 size-5 accent-ink" />
                <span>
                  Waitlist when full
                  <span className="block text-sm font-normal text-ink-muted">People move up when someone cancels.</span>
                </span>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="registrationOpensAt" className="font-medium">Opens</label>
                <input id="registrationOpensAt" name="registrationOpensAt" type="datetime-local" defaultValue={defaults.registrationOpensAt} className={input} {...aria("registrationOpensAt")} />
                <p className={hint}>Empty = opens when you click “Open registration”.</p>
                <Err errors={errors} name="registrationOpensAt" />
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
          </div>
        </TabCard>

        <TabCard tab="For attendees" role="build" icon={<Step n={4} />}>
          <div className="space-y-5">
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
                <p className={hint}>Comma-separated, up to 6. Used by the filters on the events page.</p>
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
              <p className={hint}>One item per line. Shown as a checklist on the event page and in the reminder email.</p>
              <Err errors={errors} name="prepMd" />
            </div>
          </div>
        </TabCard>

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-tile)] border-2 border-ink bg-white/95 px-4 py-3 shadow-hard backdrop-blur">
          <Button type="submit" variant="pop" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
          <p role="status" aria-live="polite" className={`font-medium ${state && !state.ok ? "text-g-red-text" : "text-g-green-text"}`}>
            {state?.message}
          </p>
          {state && !state.ok && state.details && (
            <ul className="w-full list-disc pl-6 text-sm text-g-red-text">
              {state.details.map((d) => <li key={d}>{d}</li>)}
            </ul>
          )}
        </div>
      </div>

      <aside aria-label="Live preview" className="xl:sticky xl:top-6">
        <TabCard tab="Live preview" role="learn" bodyClassName="bg-g-blue-pastel/40">
          <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4">
            <KindChip kind={kind as EventKind} />
            <p className={`mt-3 text-xl leading-tight font-medium break-words ${title ? "" : "text-ink-muted"}`}>{title || "Your event title"}</p>
            <p className={`mt-2 text-sm break-words ${summary ? "" : "text-ink-muted"}`}>{summary || "The one-line summary shows here."}</p>
            <dl className="mt-4 space-y-1 border-t-2 border-dashed border-ink/20 pt-3 font-mono text-xs">
              <div className="flex gap-2"><dt className="text-ink-muted">When</dt><dd suppressHydrationWarning>{when ?? "Pick a start time"}</dd></div>
              <div className="flex gap-2"><dt className="text-ink-muted">Where</dt><dd className="break-words">{online ? "Online" : venue || "Add a venue"}</dd></div>
              <div className="flex gap-2"><dt className="text-ink-muted">Seats</dt><dd>{capacity ? capacity : "Unlimited"}</dd></div>
            </dl>
          </div>
          <p className="mt-3 font-mono text-xs break-all text-ink-muted">/events/{slug || "…"}</p>
          <p className="mt-2 text-sm text-ink-muted">Roughly how it appears in the events list and on its own page once you publish.</p>
        </TabCard>
      </aside>
    </form>
  );
}
