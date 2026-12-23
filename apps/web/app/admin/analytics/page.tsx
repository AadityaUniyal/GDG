import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { attendanceFunnel, checkInsByKind, memberGrowth, pctChange, registrationsByWeek } from "@gdg/core/modules/analytics";
import { getAdminOverview } from "@gdg/core/modules/events";
import { kindLabel } from "@gdg/ui/ui/kind-chip";
import { BarList, ChartCard, ColumnChart, DataTable, Kpi } from "@/components/console/charts";
import { ConsoleHeader } from "@/components/console/header";
import { StaffGate } from "@/components/admin/staff-gate";

export const metadata: Metadata = { title: "Analytics" };

const WEEK = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function AnalyticsPage() {
  return (
    <>
      <ConsoleHeader eyebrow="Pulse" title="Analytics" description="How the chapter is growing and whether people turn up. Counts only: no individual tracking." />
      <Suspense fallback={<div className="mt-8 h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Analytics />
      </Suspense>
    </>
  );
}

async function Analytics() {
  await connection();
  return (
    <StaffGate permission="analytics:read" next="/admin/analytics">
      {async () => {
        const now = new Date();
        const [weeks, funnel, kinds, growth, overview] = await Promise.all([
          registrationsByWeek(db, now, 12),
          attendanceFunnel(db, now, 8),
          checkInsByKind(db),
          memberGrowth(db, now, 30),
          getAdminOverview(db, now),
        ]);
        const regs12 = weeks.reduce((s, w) => s + w.value, 0);
        const half = Math.floor(weeks.length / 2);
        const recent = weeks.slice(half).reduce((s, w) => s + w.value, 0);
        const earlier = weeks.slice(0, half).reduce((s, w) => s + w.value, 0);

        return (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi role="build" label="Members" value={growth.total} delta={pctChange(growth.current, growth.previous)} hint={`+${growth.current} in 30 days`} />
              <Kpi role="learn" label="Registrations · 12 wks" value={regs12} delta={pctChange(recent, earlier)} hint="last 6 vs previous 6 wks" />
              <Kpi role="celebrate" label="Show-up rate" value={overview.attendanceRate === null ? "—" : `${overview.attendanceRate}%`} hint="checked in ÷ confirmed, past events" />
              <Kpi role="learn" label="Check-ins · all time" value={overview.checkIns} />
            </div>

            <ChartCard
              title="Registrations per week"
              subtitle="New registrations, all events, Monday-start weeks (IST)"
              table={<DataTable head={["Week of", "Registrations"]} rows={weeks.map((w) => [WEEK.format(new Date(`${w.week}T00:00:00Z`)), w.value])} />}
            >
              <ColumnChart
                label="Registrations per week, last 12 weeks"
                tickEvery={2}
                data={weeks.map((w) => {
                  const d = WEEK.format(new Date(`${w.week}T00:00:00Z`));
                  return { key: w.week, label: d, value: w.value, tip: `Week of ${d} · ${w.value} registration${w.value === 1 ? "" : "s"}` };
                })}
              />
            </ChartCard>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <ChartCard
                title="Did people show up?"
                subtitle="Checked in ÷ confirmed, most recent past events"
                table={
                  <DataTable
                    head={["Event", "Date", "Registered", "Confirmed", "Checked in", "Show-up"]}
                    rows={funnel.map((e) => [e.title, DAY.format(e.startsAt), e.registered, e.confirmed, e.checkedIn, e.confirmed ? `${Math.round((e.checkedIn / e.confirmed) * 100)}%` : "—"])}
                  />
                }
              >
                <BarList
                  label="Show-up rate by event"
                  format={(n) => `${n}%`}
                  data={[...funnel].reverse().map((e) => ({
                    key: e.id,
                    label: e.title,
                    value: e.confirmed ? Math.round((e.checkedIn / e.confirmed) * 100) : 0,
                    detail: `${e.checkedIn}/${e.confirmed}`,
                  }))}
                />
              </ChartCard>

              <ChartCard title="Check-ins by event type" subtitle="All time" table={<DataTable head={["Type", "Check-ins"]} rows={kinds.map((k) => [kindLabel(k.kind), k.n])} />}>
                <BarList label="Check-ins by event type" data={kinds.map((k) => ({ key: k.kind, label: kindLabel(k.kind), value: k.n }))} />
              </ChartCard>
            </div>

            <p className="text-sm text-ink-muted">
              Small numbers swing a lot: a show-up rate from 10 people is a hint, not a trend. Compare like with like (workshops with workshops).
            </p>
          </div>
        );
      }}
    </StaffGate>
  );
}
