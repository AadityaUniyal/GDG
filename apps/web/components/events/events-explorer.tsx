"use client";

import { useDeferredValue, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { EventKind } from "@gdg/core/db/schema";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { openBuddy } from "@gdg/ui/buddy/buddy-chat";
import { cn } from "@gdg/ui/ui/cn";
import { kindLabel } from "@gdg/ui/ui/kind-chip";

export type ExplorerItem = {
  id: string;
  kind: EventKind;
  when: "upcoming" | "past";
  text: string;
  level: "beginner" | "intermediate" | "advanced" | null;
  topics: string[];
  hasResources: boolean;
};
const LEVELS = [
  ["beginner", "Beginner"],
  ["intermediate", "Intermediate"],
  ["advanced", "Advanced"],
] as const;
type When = "upcoming" | "past" | "all";

const KIND_BG: Record<EventKind, string> = {
  workshop: "bg-g-blue-pastel",
  talk: "bg-g-yellow-pastel",
  hackathon: "bg-g-red-pastel",
  study_jam: "bg-g-green-pastel",
  meetup: "bg-g-blue-pastel",
  social: "bg-g-yellow-pastel",
  devfest: "bg-g-green-pastel",
};

/**
 * Filter bar + results for the events page. The cards themselves are server-rendered and passed
 * in by id, so filtering is instant and needs no extra requests.
 */
export function EventsExplorer({ items, cards }: { items: ExplorerItem[]; cards: Record<string, ReactNode> }) {
  const hasUpcoming = items.some((i) => i.when === "upcoming");
  const [when, setWhen] = useState<When>(hasUpcoming ? "upcoming" : "all");
  const [kind, setKind] = useState<EventKind | null>(null);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<ExplorerItem["level"]>(null);
  const [topic, setTopic] = useState("");
  const [withResources, setWithResources] = useState(false);
  const topicId = useId();
  const q = useDeferredValue(query.trim().toLowerCase());
  const searchId = useId();

  const inWhen = useMemo(() => items.filter((i) => when === "all" || i.when === when), [items, when]);
  const kinds = useMemo(() => {
    const counts = new Map<EventKind, number>();
    for (const i of inWhen) counts.set(i.kind, (counts.get(i.kind) ?? 0) + 1);
    return [...counts.entries()];
  }, [inWhen]);
  const topics = useMemo(() => [...new Set(inWhen.flatMap((i) => i.topics))].sort((a, b) => a.localeCompare(b)), [inWhen]);
  const levelsPresent = useMemo(() => new Set(inWhen.map((i) => i.level).filter(Boolean)), [inWhen]);
  const anyResources = inWhen.some((i) => i.hasResources);
  const shown = inWhen.filter(
    (i) =>
      (!kind || i.kind === kind) &&
      (!q || i.text.includes(q)) &&
      // "Beginner" also shows events open to everyone (no level set): those welcome beginners too.
      (!level || i.level === level || (level === "beginner" && i.level === null)) &&
      (!topic || i.topics.includes(topic)) &&
      (!withResources || i.hasResources),
  );
  const count = (w: When) => items.filter((i) => w === "all" || i.when === w).length;

  const tabs: { id: When; label: string }[] = [
    { id: "upcoming", label: "Upcoming" },
    { id: "past", label: "Past" },
    { id: "all", label: "All" },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 rounded-[1.5rem] border-2 border-ink bg-white p-3 shadow-hard sm:p-4 lg:flex-row lg:items-center">
        {/* When */}
        <div role="radiogroup" aria-label="Show events" className="flex shrink-0 gap-1 rounded-full border-2 border-ink bg-off-white p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={when === t.id}
              onClick={() => {
                setWhen(t.id);
                setKind(null);
                setTopic("");
                setWithResources(false);
                // The level buttons only show levels present in the new tab, so a kept level could
                // filter everything out with no visible way to clear it.
                setLevel(null);
              }}
              className={cn(
                "flex-1 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                when === t.id ? "bg-ink text-white" : "hover:bg-white",
              )}
            >
              {t.label} <span className={cn("font-mono text-xs", when === t.id ? "text-white/70" : "text-ink-muted")}>{count(t.id)}</span>
            </button>
          ))}
        </div>

        {/* Kinds */}
        <div className="flex flex-1 flex-wrap gap-2" role="group" aria-label="Filter by type">
          <button
            type="button"
            aria-pressed={kind === null}
            onClick={() => setKind(null)}
            className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium transition-transform hover:-translate-y-0.5", kind === null ? "bg-ink text-white" : "bg-white")}
          >
            All types
          </button>
          {kinds.map(([k, n]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(kind === k ? null : k)}
              className={cn(
                "rounded-full border-2 border-ink px-3 py-1 text-sm font-medium transition-transform hover:-translate-y-0.5",
                kind === k ? "bg-ink text-white" : KIND_BG[k],
              )}
            >
              {kindLabel(k)} <span className="font-mono text-xs opacity-70">{n}</span>
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative lg:w-64">
          <label htmlFor={searchId} className="sr-only">
            Search events
          </label>
          <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Flutter, AI, lab…"
            className="min-h-11 w-full rounded-full border-2 border-ink bg-white py-2 pr-4 pl-10 text-[15px] outline-none placeholder:text-ink-muted focus:border-g-blue"
          />
        </div>
      </div>

      {(levelsPresent.size > 0 || topics.length > 0 || anyResources) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
          {levelsPresent.size > 0 && (
            <div role="group" aria-label="Filter by level" className="flex flex-wrap gap-2">
              {LEVELS.filter(([v]) => levelsPresent.has(v) || (v === "beginner" && inWhen.some((i) => i.level === null))).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={level === v}
                  onClick={() => setLevel(level === v ? null : v)}
                  className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium transition-transform hover:-translate-y-0.5", level === v ? "bg-ink text-white" : "bg-white")}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          {topics.length > 0 && (
            <>
              <label htmlFor={topicId} className="sr-only">
                Filter by topic
              </label>
              <select
                id={topicId}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="min-h-9 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium"
              >
                <option value="">Any topic</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </>
          )}
          {anyResources && (
            <button
              type="button"
              aria-pressed={withResources}
              onClick={() => setWithResources(!withResources)}
              className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium transition-transform hover:-translate-y-0.5", withResources ? "bg-ink text-white" : "bg-g-blue-pastel")}
            >
              Has slides &amp; code
            </button>
          )}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {shown.length} event{shown.length === 1 ? "" : "s"} shown
      </p>

      {shown.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 rounded-[2rem] border-2 border-dashed border-ink/40 px-6 py-12 text-center">
          <BuddyAvatar mood="thinking" size={88} />
          <p className="text-lg font-medium">Nothing matches that.</p>
          <p className="max-w-sm text-ink-muted">Try another filter, or ask Byte. It knows everything on the calendar.</p>
          <button
            type="button"
            onClick={() => openBuddy(q ? `Any events about ${q}?` : "What's coming up?")}
            className="mt-2 rounded-full border-2 border-ink bg-g-yellow px-5 py-2 font-medium shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
          >
            Ask Byte
          </button>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((i, n) => (
            <li key={`${when}-${kind}-${level}-${topic}-${withResources}-${i.id}`} className={cn("pop-in", i.when === "past" && "opacity-90 saturate-[.85]")} style={{ "--d": `${Math.min(n, 8) * 50}ms` } as CSSProperties}>
              {cards[i.id]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
