"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";

export type ProfileValues = {
  handle: string;
  program: string;
  gradYear: string;
  bio: string;
  githubUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
  isPublic: boolean;
  webProfile: boolean;
  openToTeam: boolean;
  skills: string;
};

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: ProfileValues;
  name: string;
  levelName: string;
  badges: { name: string; tone: string }[];
};

const TONE_BG: Record<string, string> = { blue: "bg-g-blue-ht", green: "bg-g-green-ht", yellow: "bg-g-yellow-ht", red: "bg-g-red-ht" };

/** The form edits a live preview of the portfolio card beside it, so members see what others will see. */
export function ProfileForm({ action, initial, name, levelName, badges }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [v, setV] = useState(initial);
  const set = <K extends keyof ProfileValues>(k: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((p) => ({ ...p, [k]: typeof p[k] === "boolean" ? (e.target as HTMLInputElement).checked : e.target.value }));
  const err = (k: string) => state?.fieldErrors?.[k];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <form action={formAction} className="space-y-5 rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone sm:p-6" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          {/* Handle on its own row, programme and year side by side: no field is left alone in a half row. */}
          <div className="sm:col-span-2">
            <Field label="Handle" hint="Your @name. Letters, numbers, dashes." error={err("handle")} htmlFor="handle">
            <div className="flex items-center rounded-xl border-2 border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-g-blue">
              <span className="pl-3 text-ink-muted">@</span>
              <input id="handle" name="handle" value={v.handle} onChange={set("handle")} maxLength={39} autoComplete="off" className="min-h-11 w-full rounded-xl bg-transparent px-1 outline-none" aria-invalid={Boolean(err("handle"))} />
            </div>
            </Field>
          </div>
          <Field label="Programme" hint="e.g. B.Tech CSE" error={err("program")} htmlFor="program">
            <input id="program" name="program" value={v.program} onChange={set("program")} maxLength={80} className={inputCls} />
          </Field>
          <Field label="Graduation year" error={err("gradYear")} htmlFor="gradYear">
            <input id="gradYear" name="gradYear" value={v.gradYear} onChange={set("gradYear")} inputMode="numeric" maxLength={4} placeholder="2027" className={inputCls} aria-invalid={Boolean(err("gradYear"))} />
          </Field>
        </div>
        <Field label="Bio" hint={`${v.bio.length} / 500`} error={err("bio")} htmlFor="bio">
          <textarea id="bio" name="bio" value={v.bio} onChange={set("bio")} rows={4} maxLength={500} placeholder="What you build, what you're learning, what you'd love help with." className={cn(inputCls, "py-2")} />
        </Field>
        <Field label="Skills" hint="Comma-separated, up to 10. e.g. Flutter, Firebase, UI design" error={err("skills")} htmlFor="skills">
          <input id="skills" name="skills" value={v.skills} onChange={set("skills")} maxLength={320} className={inputCls} aria-invalid={Boolean(err("skills"))} />
        </Field>
        {/* Three links side by side only when the form is wide enough for a whole address to show. */}
        <div className="grid gap-5 md:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
          <Field label="GitHub" error={err("githubUrl")} htmlFor="githubUrl">
            <input id="githubUrl" name="githubUrl" value={v.githubUrl} onChange={set("githubUrl")} placeholder="https://github.com/…" type="url" className={inputCls} aria-invalid={Boolean(err("githubUrl"))} />
          </Field>
          <Field label="LinkedIn" error={err("linkedinUrl")} htmlFor="linkedinUrl">
            <input id="linkedinUrl" name="linkedinUrl" value={v.linkedinUrl} onChange={set("linkedinUrl")} placeholder="https://linkedin.com/in/…" type="url" className={inputCls} aria-invalid={Boolean(err("linkedinUrl"))} />
          </Field>
          <Field label="Website" error={err("websiteUrl")} htmlFor="websiteUrl">
            <input id="websiteUrl" name="websiteUrl" value={v.websiteUrl} onChange={set("websiteUrl")} placeholder="https://…" type="url" className={inputCls} aria-invalid={Boolean(err("websiteUrl"))} />
          </Field>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-off-white p-4">
          <input type="checkbox" name="isPublic" checked={v.isPublic} onChange={set("isPublic")} className="mt-1 size-5 accent-ink" />
          <span>
            <span className="block font-medium">Let other members see my portfolio</span>
            <span className="block text-sm text-ink-muted">Used by the member directory when it launches: name, handle, bio, links and badges. Never your email or roll number.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-off-white p-4">
          <input type="checkbox" name="webProfile" checked={v.webProfile} onChange={set("webProfile")} className="mt-1 size-5 accent-ink" aria-describedby="webProfile-hint" />
          <span>
            <span className="block font-medium">Give me a public page I can share</span>
            <span id="webProfile-hint" className="block text-sm text-ink-muted">
              Anyone with the link can see {v.handle ? <span className="font-mono">/u/{v.handle.toLowerCase()}</span> : "your page"}: name, bio, skills, links, badges and published projects. Handy for a CV. Never your email or roll number.
            </span>
            {err("webProfile") && <span className="mt-1 block text-sm font-medium text-g-red-text">{err("webProfile")}</span>}
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-off-white p-4">
          <input type="checkbox" name="openToTeam" checked={v.openToTeam} onChange={set("openToTeam")} className="mt-1 size-5 accent-ink" />
          <span>
            <span className="block font-medium">I&apos;m looking for a hackathon team</span>
            <span className="block text-sm text-ink-muted">Other signed-in members see your name, programme, year, bio, skills and GitHub/LinkedIn links in the teammate finder, plus which upcoming events you share with them.</span>
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-6 font-medium text-white disabled:opacity-50">
            {pending ? "Saving…" : "Save profile"}
          </button>
          <p role="status" aria-live="polite" className={cn("font-medium", state?.ok ? "text-g-green-text" : "text-g-red-text")}>
            {state?.message}
          </p>
        </div>
      </form>

      <aside aria-label="Preview of your portfolio card" className="xl:sticky xl:top-8 xl:self-start">
        <p className="mb-2 font-mono text-xs text-ink-muted uppercase">Live preview</p>
        <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-tone-lg">
          <div className="-mx-6 -mt-6 mb-5 h-20 rounded-t-[calc(var(--radius-card)-2px)] bg-[linear-gradient(90deg,#4285f4_0_25%,#ea4335_25%_50%,#f9ab00_50%_75%,#34a853_75%)]" />
          <p className="text-2xl font-medium">{name}</p>
          <p className="text-ink-muted">
            {v.handle ? `@${v.handle.toLowerCase()}` : "@your-handle"} · {levelName}
          </p>
          {(v.program || v.gradYear) && (
            <p className="mt-1 font-mono text-xs uppercase">
              {v.program}
              {v.program && v.gradYear && " · "}
              {v.gradYear && `Class of ${v.gradYear}`}
            </p>
          )}
          <p className={cn("mt-4 whitespace-pre-line", !v.bio && "text-ink-muted italic")}>{v.bio || "Your bio goes here."}</p>
          {v.skills.trim() && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills">
              {v.skills
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 10)
                .map((s) => (
                  <li key={s} className="rounded-full border-2 border-ink bg-off-white px-2.5 py-0.5 text-xs">
                    {s}
                  </li>
                ))}
            </ul>
          )}
          {badges.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Badges">
              {badges.slice(0, 6).map((b) => (
                <li key={b.name} className={cn("rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-medium", TONE_BG[b.tone])}>
                  {b.name}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              ["GitHub", v.githubUrl],
              ["LinkedIn", v.linkedinUrl],
              ["Website", v.websiteUrl],
            ]
              .filter(([, url]) => url)
              .map(([label]) => (
                <span key={label} className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium">
                  {label} <Icon name="arrow" size={14} />
                </span>
              ))}
          </div>
          <p className="mt-5 font-mono text-[11px] text-ink-muted uppercase">{v.webProfile ? "Public page: anyone with the link" : v.isPublic ? "Visible to members" : "Private: only you see this"}</p>
        </div>
      </aside>
    </div>
  );
}

const inputCls = "min-h-11 w-full rounded-xl border-2 border-ink px-3";

function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: string; error?: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p className="mt-1 text-sm font-medium text-g-red-text">{error}</p>}
    </div>
  );
}
