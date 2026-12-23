"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";

/**
 * Live system check on the Console overview. Every 30 s while the tab is visible (and on "Check now") it calls
 * /api/health, which runs `select 1` on the database, and splits the time into the two hops:
 * browser → server (total minus the database time) and server → database (measured on the server).
 * Status is always shown as words and a symbol as well as colour.
 */
type Hop = { ms: number | null; state: "ok" | "slow" | "down" | "idle" };
type Result = { browser: Hop; db: Hop; region: string | null; at: Date; overall: "ok" | "slow" | "down" };

const EVERY_MS = 30_000;
// Above these the hop is called slow. The database runs next to the server, so its bar is lower.
const SLOW = { browser: 1500, db: 400 };

function grade(ms: number, slowAt: number): Hop["state"] {
  return ms > slowAt ? "slow" : "ok";
}

async function runCheck(): Promise<Result> {
  const started = performance.now();
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    const total = Math.round(performance.now() - started);
    const body = (await res.json().catch(() => ({}))) as { latencyMs?: number; region?: string };
    if (!res.ok || typeof body.latencyMs !== "number") {
      // The server answered but the database did not.
      return { browser: { ms: total, state: grade(total, SLOW.browser) }, db: { ms: null, state: "down" }, region: body.region ?? null, at: new Date(), overall: "down" };
    }
    const dbMs = body.latencyMs;
    const browserMs = Math.max(0, total - dbMs);
    const browser = { ms: browserMs, state: grade(browserMs, SLOW.browser) } as Hop;
    const db = { ms: dbMs, state: grade(dbMs, SLOW.db) } as Hop;
    return { browser, db, region: body.region ?? null, at: new Date(), overall: browser.state === "ok" && db.state === "ok" ? "ok" : "slow" };
  } catch {
    return { browser: { ms: null, state: "down" }, db: { ms: null, state: "idle" }, region: null, at: new Date(), overall: "down" };
  }
}

const STATE = {
  ok: { label: "OK", symbol: "✓", dot: "bg-g-green", chip: "bg-g-green-pastel" },
  slow: { label: "Slow", symbol: "!", dot: "bg-g-yellow", chip: "bg-g-yellow-pastel" },
  down: { label: "Not answering", symbol: "✕", dot: "bg-g-red", chip: "bg-g-red-pastel" },
  idle: { label: "Not checked", symbol: "–", dot: "bg-ink/20", chip: "bg-off-white" },
} as const;

const SUMMARY = {
  ok: "Everything is answering normally",
  slow: "Working, but slower than usual",
  down: "Something is not answering",
} as const;

export function SystemCheck() {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  // The time "checked N s ago" is measured against; kept in state so render stays pure.
  const [now, setNow] = useState(0);

  const check = useCallback(async () => {
    setBusy(true);
    setResult(await runCheck());
    setNow(Date.now());
    setBusy(false);
  }, []);

  useEffect(() => {
    // The first check runs straight away; then every 30 s, skipped while the tab is hidden.
    const first = setTimeout(check, 0);
    const every = setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    // "Checked 12 s ago" stays current between checks.
    const clock = setInterval(() => setNow(Date.now()), 5_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  const overall = result?.overall;
  const ago = result ? Math.max(0, Math.round((now - result.at.getTime()) / 1000)) : null;

  return (
    <section aria-labelledby="system-h" className="console-card mt-6 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <h2 id="system-h" className="flex items-center gap-2 font-medium">
          <span aria-hidden="true" className={cn("relative flex size-2.5")}>
            {overall === "ok" && <span className="absolute inline-flex size-full animate-ping rounded-full bg-g-green opacity-60" />}
            <span className={cn("relative inline-flex size-2.5 rounded-full", overall ? STATE[overall].dot : "bg-ink/20")} />
          </span>
          Live system check
        </h2>
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <span aria-live="polite">{result ? `${SUMMARY[result.overall]} · checked ${ago} s ago` : "Checking…"}</span>
          <button
            type="button"
            onClick={() => void check()}
            disabled={busy}
            className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border-2 border-ink bg-white px-3 text-sm font-medium text-ink shadow-[2px_2px_0_var(--color-ink)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
          >
            {busy ? "Checking…" : "Check now"}
          </button>
        </div>
      </div>
      <ol className="grid gap-3 p-5 sm:grid-cols-3">
        <Stage n={1} title="Your browser" detail="This page, running" hop={{ ms: null, state: result ? (result.browser.state === "down" ? "down" : "ok") : "idle" }} />
        <Stage n={2} title={`Server${result?.region ? ` · ${result.region}` : ""}`} detail="Browser → server" hop={result?.browser ?? { ms: null, state: "idle" }} />
        <Stage n={3} title="Database" detail="Server → database" hop={result?.db ?? { ms: null, state: "idle" }} />
      </ol>
    </section>
  );
}

function Stage({ n, title, detail, hop }: { n: number; title: string; detail: string; hop: Hop }) {
  const s = STATE[hop.state];
  return (
    <li className={cn("flex items-center gap-3 rounded-[var(--radius-tile)] border-2 border-ink p-3", s.chip)}>
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-white font-mono text-sm font-bold">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="text-xs text-ink-muted">{detail}</p>
      </div>
      <p className="text-right">
        <span className="block font-mono text-lg font-bold tabular-nums">{hop.ms === null ? s.symbol : `${hop.ms} ms`}</span>
        <span className="text-xs">{s.label}</span>
      </p>
    </li>
  );
}
