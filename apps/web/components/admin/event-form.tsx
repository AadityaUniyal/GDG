"use client";

import { startTransition, useActionState, useState } from "react";
import type { EventKind } from "@gdg/core/db/schema";
import {
  DEFAULT_EVENT_FEATURES,
  DEFAULT_EVENT_THEME,
  type EventBanner,
  type EventColour,
  type EventFeatures,
  type EventTheme,
} from "@gdg/core/db/schema/event-settings";
import { EventCover, lookTone } from "@gdg/ui/events/event-cover";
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
  interestFormUrl: string;
  communityUrl: string;
  capacity: string;
  waitlistEnabled: boolean;
  registrationOpensAt: string;
  registrationClosesAt: string;
  level: string;
  topics: string;
  prepMd: string;
  theme: EventTheme;
  features: EventFeatures;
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
  interestFormUrl: "",
  communityUrl: "",
  capacity: "",
  waitlistEnabled: true,
  registrationOpensAt: "",
  registrationClosesAt: "",
  level: "",
  topics: "",
  prepMd: "",
  theme: DEFAULT_EVENT_THEME,
  features: DEFAULT_EVENT_FEATURES,
};

/** Card colours, each a Launchpad role. Class names are written out in full so Tailwind keeps them. */
const COLOURS: { value: EventColour; label: string; role: string; swatch: string; card: string }[] = [
  { value: "blue", label: "Blue", role: "Learn", swatch: "bg-g-blue", card: "bg-g-blue-pastel" },
  { value: "green", label: "Green", role: "Build", swatch: "bg-g-green", card: "bg-g-green-pastel" },
  { value: "yellow", label: "Yellow", role: "Celebrate", swatch: "bg-g-yellow", card: "bg-g-yellow-pastel" },
  { value: "red", label: "Red", role: "Live", swatch: "bg-g-red", card: "bg-g-red-pastel" },
];

/** The brand guide's banner templates (EventCover draws them). */
const BANNERS: { value: EventBanner; label: string }[] = [
  { value: "upcoming", label: "Coming up" },
  { value: "join", label: "Join us" },
  { value: "agenda", label: "Agenda" },
  { value: "community", label: "Community" },
  { value: "celebrate", label: "Celebrate" },
  { value: "photo", label: "Your photo" },
];

const HUB_FEATURES: { name: string; key: "challenges" | "announcements" | "agenda" | "resources"; label: string; hint: string }[] = [
  { name: "featChallenges", key: "challenges", label: "Tasks and submissions", hint: "Post tasks in the hub; people submit a link or text and you review them." },
  { name: "featAnnouncements", key: "announcements", label: "Event announcements", hint: "Updates shown only inside this event's hub." },
  { name: "featAgenda", key: "agenda", label: "Agenda", hint: "The sessions you add in the Hub tab or under Extras." },
  { name: "featResources", key: "resources", label: "Resources", hint: "Slides, repos and links you add under Extras." },
];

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
  const [colour, setColour] = useState<EventColour>(defaults.theme.colour);
  const [emoji, setEmoji] = useState(defaults.theme.emoji);
  const [banner, setBanner] = useState<EventBanner>(defaults.theme.banner);
  const [imageUrl, setImageUrl] = useState(defaults.theme.bannerImageUrl ?? "");
  const [leaderboard, setLeaderboard] = useState(defaults.features.leaderboard);
  const [hubOn, setHubOn] = useState(defaults.features.hub);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  const aria = (name: string) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});
  const when = previewWhen(startsAt);
  // Only a full https link is drawn, so a half-typed address never shows as a broken image in the preview.
  const look = { colour, banner, emoji, imageUrl: /^https:\/\/\S+$/.test(imageUrl) ? imageUrl : null };
  const colourCard = COLOURS.find((c) => c.value === colour)?.card ?? "";

  return (
    <form
      // POST, so a submit before hydration never puts the fields in the URL.
      method="post"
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
      {/* The hub settings as opened: settings left untouched here keep their saved value (see updateEvent). */}
      <input type="hidden" name="featuresBase" value={JSON.stringify(defaults.features)} />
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
                      className="transition-[translate,box-shadow,background-color] duration-150 peer-checked:-translate-y-0.5 peer-checked:shadow-[3px_3px_0_0_var(--color-ink)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-g-blue peer-checked:ring-2 peer-checked:ring-ink peer-[:not(:checked)]:bg-white hover:-translate-y-0.5"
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
              <input type="checkbox" name="isOnline" checked={online} onChange={(e) => setOnline(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ink" />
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
                <input id="meetingUrl" name="meetingUrl" inputMode="url" defaultValue={defaults.meetingUrl} placeholder="https://zoom.us/j/… or a Meet code" className={input} {...aria("meetingUrl")} />
                <p className={hint}>Any call link: Google Meet, Zoom, Teams, Jitsi… Only confirmed registrants see it.</p>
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
                <input type="checkbox" name="waitlistEnabled" defaultChecked={defaults.waitlistEnabled} className="mt-0.5 size-5 shrink-0 accent-ink" />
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="interestFormUrl" className="font-medium">Interest form (optional)</label>
                <input id="interestFormUrl" name="interestFormUrl" type="url" defaultValue={defaults.interestFormUrl} placeholder="https://forms.gle/…" className={input} {...aria("interestFormUrl")} />
                <p className={hint}>Step 1 on the event page. People fill it first, then register here to get their GDG Pass. Its answers stay in the form.</p>
                <Err errors={errors} name="interestFormUrl" />
              </div>
              <div>
                <label htmlFor="communityUrl" className="font-medium">Community group link (optional)</label>
                <input id="communityUrl" name="communityUrl" type="url" defaultValue={defaults.communityUrl} placeholder="https://chat.whatsapp.com/…" className={input} {...aria("communityUrl")} />
                <p className={hint}>Shown only to people with a confirmed pass, never on the public page.</p>
                <Err errors={errors} name="communityUrl" />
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

        <TabCard tab="Look & event hub" role="celebrate" icon={<Step n={5} />}>
          <div className="space-y-6">
            <fieldset>
              <legend className="font-medium">Card colour</legend>
              <p className={hint}>Used for the event card, its page and its hub in GDG Pass. One colour family per event, as the brand guide asks.</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {COLOURS.map((c) => (
                  <label key={c.value} className="cursor-pointer">
                    <input type="radio" name="themeColour" value={c.value} checked={colour === c.value} onChange={() => setColour(c.value)} className="peer sr-only" />
                    <span
                      className={`flex items-center gap-3 rounded-xl border-2 border-ink p-3 transition-[translate,box-shadow] duration-150 peer-checked:-translate-y-0.5 peer-checked:shadow-[3px_3px_0_0_var(--color-ink)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-g-blue ${c.card}`}
                    >
                      <span aria-hidden="true" className={`size-6 shrink-0 rounded-full border-2 border-ink ${c.swatch}`} />
                      <span className="leading-tight">
                        <span className="block font-medium">{c.label}</span>
                        <span className="block text-xs text-ink-muted">{c.role}</span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="max-w-xs">
              <label htmlFor="themeEmoji" className="font-medium">Emoji (optional)</label>
              <input id="themeEmoji" name="themeEmoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="e.g. 🚀" maxLength={16} className={`${input} text-lg`} />
              <p className={hint}>One emoji for the card and hub header.</p>
            </div>
            <fieldset>
              <legend className="font-medium">Banner</legend>
              <p className={hint}>The art at the top of the event card and page, drawn in the card colour.</p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {BANNERS.map((b) => (
                  <label key={b.value} className="cursor-pointer">
                    <input type="radio" name="themeBanner" value={b.value} checked={banner === b.value} onChange={() => setBanner(b.value)} className="peer sr-only" />
                    <span className="block overflow-hidden rounded-xl border-2 border-ink bg-white transition-[translate,box-shadow] duration-150 peer-checked:-translate-y-0.5 peer-checked:shadow-[3px_3px_0_0_var(--color-ink)] peer-checked:[&>span:last-child]:bg-ink peer-checked:[&>span:last-child]:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-g-blue hover:-translate-y-0.5">
                      {b.value === "photo" && !look.imageUrl ? (
                        <span aria-hidden="true" className={`grid h-20 place-items-center border-b-2 border-ink ${colourCard}`}>
                          <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="5" width="18" height="14" rx="3" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="M21 16l-5-5-8 8" />
                          </svg>
                        </span>
                      ) : (
                        <span aria-hidden="true" className="block">
                          <EventCover look={{ ...look, banner: b.value, emoji: "" }} className="h-20 border-b-2 border-ink" />
                        </span>
                      )}
                      <span className="block px-3 py-2 text-sm font-medium">{b.label}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {banner === "photo" ? (
              <div>
                <label htmlFor="themeBannerImageUrl" className="font-medium">Photo link *</label>
                <input
                  id="themeBannerImageUrl"
                  name="themeBannerImageUrl"
                  type="url"
                  inputMode="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://…"
                  className={input}
                />
                <p className={hint}>An https link to a wide image (about 3:1). It is cropped to fit, so keep faces near the middle.</p>
              </div>
            ) : (
              // Keep a saved photo link when another template is picked, so switching back does not lose it.
              <input type="hidden" name="themeBannerImageUrl" value={imageUrl} />
            )}
            <Err errors={errors} name="theme" />

            <fieldset className="space-y-3">
              <legend className="font-medium">Event hub</legend>
              <div className="rounded-xl border-2 border-ink bg-g-green-pastel/60 p-3">
                <label className="flex cursor-pointer items-start gap-3 font-medium">
                  <input type="checkbox" name="featHub" checked={hubOn} onChange={(e) => setHubOn(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ink" />
                  <span>
                    Give this event its own hub
                    <span className="block text-sm font-normal text-ink-muted">
                      Confirmed participants get a private space at <span className="font-mono">/e/{slug || "…"}</span>: today&apos;s banner, sessions with Join buttons,
                      projects, tasks and the leaderboard. Fill it from the event&apos;s Hub tab after saving.
                    </span>
                  </span>
                </label>
                <div className={`mt-3 grid gap-3 border-t-2 border-dashed border-ink/20 pt-3 sm:grid-cols-2 ${hubOn ? "" : "opacity-50"}`}>
                  <div>
                    <label htmlFor="themeSkin" className="text-sm font-medium">Hub look</label>
                    <select id="themeSkin" name="themeSkin" defaultValue={defaults.theme.skin} className={input}>
                      <option value="gdg">Standard</option>
                      <option value="git">Open source (branch lines, commit-graph journey, Forky)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="featAttendancePoints" className="text-sm font-medium">Points per session attended</label>
                    <input
                      id="featAttendancePoints"
                      name="featAttendancePoints"
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      defaultValue={defaults.features.attendancePoints}
                      className={input}
                      {...aria("features")}
                    />
                    <p className={hint}>Given when someone taps &quot;I&apos;m here&quot; during a live session. 0 = none.</p>
                  </div>
                  <label className={`${toggle} sm:col-span-2`}>
                    <input type="checkbox" name="featProjects" defaultChecked={defaults.features.projects} className="mt-0.5 size-5 shrink-0 accent-ink" />
                    <span>
                      GitHub projects
                      <span className="block text-sm font-normal text-ink-muted">
                        Paste repository links; the hub shows each repo&apos;s description, health checks and beginner issues straight from GitHub.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
              <p className={hint}>Switch on what this event needs. Participants only see the parts that are on.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {HUB_FEATURES.map((f) => (
                  <label key={f.name} className={toggle}>
                    <input type="checkbox" name={f.name} defaultChecked={defaults.features[f.key]} className="mt-0.5 size-5 shrink-0 accent-ink" />
                    <span>
                      {f.label}
                      <span className="block text-sm font-normal text-ink-muted">{f.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="rounded-xl border-2 border-ink bg-g-yellow-pastel/50 p-3">
                <label className="flex cursor-pointer items-start gap-3 font-medium">
                  <input
                    type="checkbox"
                    name="featLeaderboard"
                    checked={leaderboard}
                    onChange={(e) => setLeaderboard(e.target.checked)}
                    className="mt-0.5 size-5 shrink-0 accent-ink"
                  />
                  <span>
                    Points and leaderboard
                    <span className="block text-sm font-normal text-ink-muted">Individual scores from accepted submissions and points you give by hand.</span>
                  </span>
                </label>
                <div className={`mt-3 grid gap-3 border-t-2 border-dashed border-ink/20 pt-3 sm:grid-cols-2 ${leaderboard ? "" : "opacity-50"}`}>
                  <div>
                    <label htmlFor="featLeaderboardVisibility" className="text-sm font-medium">Who sees the board</label>
                    <select id="featLeaderboardVisibility" name="featLeaderboardVisibility" defaultValue={defaults.features.leaderboardVisibility} className={input}>
                      <option value="public">Everyone, with names</option>
                      <option value="anonymous">Everyone, without other people’s names</option>
                      <option value="hidden">Only the team (Console)</option>
                    </select>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 self-end rounded-xl border-2 border-ink bg-white p-3 text-sm font-medium has-[:checked]:bg-g-blue-pastel">
                    <input type="checkbox" name="featLeaderboardFrozen" defaultChecked={defaults.features.leaderboardFrozen} className="mt-0.5 size-5 shrink-0 accent-ink" />
                    <span>
                      Freeze the board
                      <span className="block font-normal text-ink-muted">Participants keep seeing the scores from when you froze it.</span>
                    </span>
                  </label>
                </div>
              </div>
              <Err errors={errors} name="features" />
            </fieldset>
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
          <div className={`overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-white shadow-tone ${lookTone(look)}`}>
            <EventCover look={look} label={title} className="h-28 border-b-2 border-ink">
              <KindChip kind={kind as EventKind} onCover />
            </EventCover>
            <div className="p-4">
              <p className={`text-xl leading-tight font-medium break-words ${title ? "" : "text-ink-muted"}`}>{title || "Your event title"}</p>
              <p className={`mt-2 text-sm break-words ${summary ? "" : "text-ink-muted"}`}>{summary || "The one-line summary shows here."}</p>
              <dl className="mt-4 space-y-1 border-t-2 border-dashed border-ink/20 pt-3 font-mono text-xs">
                <div className="flex gap-2"><dt className="text-ink-muted">When</dt><dd suppressHydrationWarning>{when ?? "Pick a start time"}</dd></div>
                <div className="flex gap-2"><dt className="text-ink-muted">Where</dt><dd className="break-words">{online ? "Online" : venue || "Add a venue"}</dd></div>
                <div className="flex gap-2"><dt className="text-ink-muted">Seats</dt><dd>{capacity ? capacity : "Unlimited"}</dd></div>
              </dl>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs break-all text-ink-muted">/events/{slug || "…"}</p>
          <p className="mt-2 text-sm text-ink-muted">Roughly how it appears in the events list and on its own page once you publish.</p>
        </TabCard>
      </aside>
    </form>
  );
}
