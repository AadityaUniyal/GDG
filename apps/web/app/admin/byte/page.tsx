import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { buddyUsage } from "@gdg/core/modules/analytics";
import { buddyConfig } from "@gdg/core/modules/buddy";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { cn } from "@gdg/ui/ui/cn";
import { StaffGate } from "@/components/admin/staff-gate";
import { ChartCard, ColumnChart, DataTable, Kpi } from "@/components/console/charts";
import { ConsoleHeader } from "@/components/console/header";
import { TestConsole } from "./test-console";

export const metadata: Metadata = { title: "Byte control room" };

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fmt = (n: number) => n.toLocaleString("en-IN");

export default function BytePage() {
  return (
    <>
      <ConsoleHeader eyebrow="Community" title="Byte control room" description="How much members use Byte, whether the AI is on, and how close today is to the daily cap. Questions themselves are never stored." />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <ControlRoom />
      </Suspense>
    </>
  );
}

async function ControlRoom() {
  await connection();
  return (
    <StaffGate permission="buddy:manage" next="/admin/byte">
      {async () => {
        const now = new Date();
        const cfg = buddyConfig();
        const days = await buddyUsage(db, now, 14);
        const today = days.at(-1) ?? { requests: 0, inputTokens: 0, outputTokens: 0, day: "" };
        const total = days.reduce((a, d) => ({ req: a.req + d.requests, inp: a.inp + d.inputTokens, out: a.out + d.outputTokens }), { req: 0, inp: 0, out: 0 });
        const capPct = Math.min(100, Math.round((today.requests / cfg.dailyCap) * 100));

        return (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
              <section className="flex items-center gap-5 rounded-2xl bg-ink p-5 text-white">
                <BuddyAvatar mood={cfg.aiEnabled ? "happy" : "idle"} size={84} track={false} />
                <div>
                  <p className="font-mono text-[11px] tracking-widest text-white/60 uppercase">Status</p>
                  <p className="mt-1 flex items-center gap-2 text-xl font-medium">
                    <span className={cn("size-2.5 rounded-full", cfg.aiEnabled ? "bg-g-green-ht" : "bg-g-yellow-ht")} aria-hidden="true" />
                    {cfg.aiEnabled ? "AI answers on" : "Scripted answers only"}
                  </p>
                  <p className="mt-1 text-sm text-white/70">
                    {cfg.aiEnabled ? "Falls back to scripted answers if AWS errors or the cap is hit." : "Set BUDDY_AI=bedrock to turn on Nova Lite."}
                  </p>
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
                <Kpi label="AI answers · 14 days" value={fmt(total.req)} />
                <Kpi label="Tokens · 14 days" value={fmt(total.inp + total.out)} hint={`${fmt(total.inp)} in · ${fmt(total.out)} out`} />
              </div>
            </div>

            <ChartCard
              title="AI answers per day"
              subtitle="Last 14 days (IST). Scripted fallback answers aren't counted."
              table={<DataTable head={["Day", "Answers", "Input tokens", "Output tokens"]} rows={days.map((d) => [DAY.format(new Date(`${d.day}T00:00:00Z`)), d.requests, d.inputTokens, d.outputTokens])} />}
            >
              <ColumnChart
                label="AI answers per day, last 14 days"
                height={160}
                tickEvery={2}
                data={days.map((d) => {
                  const label = DAY.format(new Date(`${d.day}T00:00:00Z`));
                  return { key: d.day, label, value: d.requests, tip: `${label} · ${d.requests} answer${d.requests === 1 ? "" : "s"} · ${fmt(d.inputTokens + d.outputTokens)} tokens` };
                })}
              />
            </ChartCard>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <ChartCard title="Test console" subtitle="Ask what a member would. Goes through the real endpoint and counts toward the cap.">
                <TestConsole />
              </ChartCard>
              <section className="console-card rounded-2xl border border-ink/10 bg-white p-5">
                <h2 className="font-medium">Configuration</h2>
                <dl className="mt-3 space-y-2.5 text-sm">
                  <Row label="Model" value={cfg.modelId} mono />
                  <Row label="Region" value={cfg.region} mono />
                  <Row label="Daily cap" value={`${cfg.dailyCap} AI answers (BUDDY_DAILY_CAP)`} />
                  <Row label="AWS access" value={cfg.usesVercelOidc ? "Vercel OIDC role (no stored keys)" : "Local AWS profile"} />
                  <Row label="Privacy" value="Questions aren't stored; only daily counts and token totals." />
                </dl>
                <p className="mt-4 rounded-xl bg-g-yellow-pastel p-3 text-xs">
                  Settings live in environment variables, so changing them is a deploy, reviewed like code. Actual spend is in AWS Cost Explorer under Amazon Bedrock.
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
