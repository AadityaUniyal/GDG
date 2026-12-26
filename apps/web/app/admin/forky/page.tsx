import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { events, resolveFeatures } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { forkyConfig, forkyUsageDays } from "@gdg/core/modules/forky";
import { cn } from "@gdg/ui/ui/cn";
import { StaffGate } from "@/components/admin/staff-gate";
import { ChartCard, ColumnChart, DataTable, Kpi } from "@/components/console/charts";
import { ConsoleHeader } from "@/components/console/header";
import { Forky } from "@/components/hub/forky";
import { ForkyTestConsole } from "./test-console";

export const metadata: Metadata = { title: "Forky control room" };

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fmt = (n: number) => n.toLocaleString("en-IN");

export default function ForkyPage() {
  return (
    <>
      <ConsoleHeader
        eyebrow="Community"
        title="Forky control room"
        description="Forky answers questions inside event hubs. This shows whether its AI is on, how close today is to the cap, and how often Google's free tier said no. Chats themselves are never stored."
      />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <ControlRoom />
      </Suspense>
    </>
  );
}

async function ControlRoom() {
  await connection();
  return (
    <StaffGate permission="buddy:manage" next="/admin/forky">
      {async () => {
        const now = new Date();
        const cfg = forkyConfig();
        const days = await forkyUsageDays(now, 14);
        const today = days.at(-1) ?? { requests: 0, inputTokens: 0, outputTokens: 0, limited: 0, day: "" };
        const total = days.reduce((a, d) => ({ req: a.req + d.requests, inp: a.inp + d.inputTokens, out: a.out + d.outputTokens, lim: a.lim + d.limited }), { req: 0, inp: 0, out: 0, lim: 0 });
        const capPct = Math.min(100, Math.round((today.requests / cfg.dailyCap) * 100));
        const hubs = (await db.select({ slug: events.slug, title: events.title, features: events.features }).from(events).orderBy(desc(events.startsAt)).limit(30))
          .filter((e) => resolveFeatures(e.features).hub)
          .map(({ slug, title }) => ({ slug, title }));
        const statusHint = cfg.aiEnabled
          ? "Falls back to scripted answers if Google rate limits it or today's cap is hit."
          : !cfg.hasKey
            ? "No GEMINI_API_KEY yet. Add a free-tier key from Google AI Studio, then set FORKY_AI=gemini."
            : "A key is set. Set FORKY_AI=gemini to turn the AI on.";

        return (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
              <section className="flex items-center gap-5 rounded-2xl bg-ink p-5 text-white">
                <Forky mood={cfg.aiEnabled ? "happy" : "sleepy"} size={84} hello={false} />
                <div>
                  <p className="font-mono text-[11px] tracking-widest text-white/60 uppercase">Status</p>
                  <p className="mt-1 flex items-center gap-2 text-xl font-medium">
                    <span className={cn("size-2.5 rounded-full", cfg.aiEnabled ? "bg-g-green-ht" : "bg-g-yellow-ht")} aria-hidden="true" />
                    {cfg.aiEnabled ? "AI answers on" : "Scripted answers only"}
                  </p>
                  <p className="mt-1 text-sm text-white/70">{statusHint}</p>
                </div>
              </section>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <div className="col-span-2 console-card rounded-2xl border border-ink/10 bg-white p-5 lg:col-span-1">
                  <p className="font-mono text-[11px] tracking-wide text-ink-muted uppercase">Today vs cap</p>
                  <p className="mt-2 text-3xl font-medium tabular-nums">
                    {today.requests}
                    <span className="text-lg text-ink-muted"> / {cfg.dailyCap}</span>
                  </p>
                  <div className="mt-2 h-2 rounded-full bg-ink/[0.06]" role="progressbar" aria-label="Share of today's AI cap used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={capPct}>
                    <div className={cn("h-full rounded-full", capPct >= 90 ? "bg-g-red" : capPct >= 60 ? "bg-g-yellow" : "bg-g-blue")} style={{ width: `${Math.max(capPct, today.requests ? 2 : 0)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{capPct}% used · resets at midnight IST</p>
                </div>
                <Kpi label="AI answers · 14 days" value={fmt(total.req)} hint={`${fmt(total.inp + total.out)} tokens`} />
                <Kpi label="Rate limited · 14 days" value={fmt(total.lim)} hint="Google said no; Forky used its script" />
              </div>
            </div>

            <ChartCard
              title="AI answers per day"
              subtitle="Last 14 days (IST). Scripted answers aren't counted."
              table={<DataTable head={["Day", "Answers", "Rate limited", "Input tokens", "Output tokens"]} rows={days.map((d) => [DAY.format(new Date(`${d.day}T00:00:00Z`)), d.requests, d.limited, d.inputTokens, d.outputTokens])} />}
            >
              <ColumnChart
                label="Forky AI answers per day, last 14 days"
                height={160}
                tickEvery={2}
                data={days.map((d) => {
                  const label = DAY.format(new Date(`${d.day}T00:00:00Z`));
                  const limited = d.limited ? ` · ${d.limited} rate limited` : "";
                  return { key: d.day, label, value: d.requests, tip: `${label} · ${d.requests} answer${d.requests === 1 ? "" : "s"}${limited} · ${fmt(d.inputTokens + d.outputTokens)} tokens` };
                })}
              />
            </ChartCard>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <ChartCard title="Test console" subtitle="Ask inside a hub, as a participant would. Uses the real endpoint and counts toward the cap.">
                <ForkyTestConsole hubs={hubs} />
              </ChartCard>
              <section className="console-card rounded-2xl border border-ink/10 bg-white p-5">
                <h2 className="font-medium">Configuration</h2>
                <dl className="mt-3 space-y-2.5 text-sm">
                  <Row label="Model" value={cfg.model} mono />
                  <Row label="Switch" value={cfg.switchedOn ? "FORKY_AI=gemini" : "Off (FORKY_AI isn't gemini)"} />
                  <Row label="API key" value={cfg.hasKey ? "Set (GEMINI_API_KEY)" : "Not set"} />
                  <Row label="Daily cap" value={`${cfg.dailyCap} AI answers (FORKY_DAILY_CAP)`} />
                  <Row label="Cost" value="₹0 · free tier key, no billing account" />
                  <Row label="Who can ask" value="Signed-in people inside an event's hub" />
                  <Row label="Privacy" value="Chats aren't stored here; only daily counts. Emails and phone numbers are removed before a question is sent." />
                </dl>
                <p className="mt-4 rounded-xl bg-g-yellow-pastel p-3 text-xs">
                  On Google&apos;s free tier, Google may use prompts to improve its products and people may review them, so the chat panel tells participants not to share personal details. Settings live in environment variables, so changing them is a deploy.
                </p>
              </section>
            </div>
          </div>
        );
      }}
    </StaffGate>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className={cn("font-medium break-words", mono && "font-mono text-xs")}>{value}</dd>
    </div>
  );
}
