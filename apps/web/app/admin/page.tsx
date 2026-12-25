import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatEventDate } from "@gdg/core/lib/format";
import { can } from "@gdg/core/lib/auth/permissions";
import { db } from "@gdg/core/lib/db";
import { registrationsByWeek } from "@gdg/core/modules/analytics";
import { getAdminOverview, listAdminEvents } from "@gdg/core/modules/events";
import { listBoard } from "@gdg/core/modules/tasks";
import { StaffGate } from "@/components/admin/staff-gate";
import { EventStatusBadge } from "@/components/admin/status-badge";
import { ChartCard, ColumnChart, Kpi } from "@/components/console/charts";
import { ConsoleHeader } from "@/components/console/header";
import { CIcon, type ConsoleIconName } from "@/components/console/icons";
import { SystemCheck } from "@/components/console/system-check";
import { ConsoleTone } from "@/components/console/tone";
import { ButtonLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";

const WEEK = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default function ConsoleHome() {
  return (
    <ConsoleTone tone="blue">
      <Suspense fallback={<div className="h-96 skeleton rounded-2xl" aria-busy="true" />}>
        <Overview />
      </Suspense>
    </ConsoleTone>
  );
}

async function Overview() {
  await connection();
  return (
    <StaffGate permission="admin:access">
      {async (viewer) => {
        const now = new Date();
        const [stats, events, weeks, board] = await Promise.all([getAdminOverview(db, now), listAdminEvents(db), registrationsByWeek(db, now, 8), listBoard(db)]);
        const upcoming = events.filter((e) => e.endsAt >= now && e.status !== "cancelled").reverse().slice(0, 4);
        const myTasks = board.filter((t) => t.status !== "done" && (t.assigneeId === viewer.user.id || !t.assigneeId)).slice(0, 5);
        const canManage = can(viewer.roles, "events:manage");
        const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
        const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

        return (
          <>
            <ConsoleHeader eyebrow={viewer.roles.filter((r) => r !== "member").join(" · ") || "staff"} title={`${greeting}, ${viewer.user.name.split(" ")[0]}`}>
              {canManage && (
                <ButtonLink href="/admin/events/new" variant="pop" className="min-h-10 px-4 text-sm">
                  <CIcon name="plus" size={16} /> New event
                </ButtonLink>
              )}
              {can(viewer.roles, "announcements:manage") && (
                <Link href="/admin/announcements" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium">
                  <CIcon name="megaphone" size={16} /> Announce
                </Link>
              )}
            </ConsoleHeader>

            <section aria-label="At a glance" className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
              <Kpi role="learn" label="Upcoming events" value={stats.upcoming} />
              <Kpi role="build" label="Drafts" value={stats.drafts} />
              <Kpi role="celebrate" label="Members" value={stats.members} />
              <Kpi role="learn" label="Registrations" value={stats.registrations30d} hint="last 30 days" />
              <Kpi role="build" label="Show-up rate" value={stats.attendanceRate === null ? "—" : `${stats.attendanceRate}%`} hint="past events" className="col-span-2 lg:col-span-1" />
            </section>

            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <section aria-labelledby="next-up" className="console-card rounded-2xl border border-ink/10 bg-white">
                <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
                  <h2 id="next-up" className="flex items-center gap-2 font-medium">
                    <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-g-blue" /> Next up
                  </h2>
                  <Link href="/admin/events" className="inline-flex min-h-8 items-center text-sm text-ink-muted hover:text-ink">All events →</Link>
                </div>
                {upcoming.length === 0 ? (
                  <EmptyState
                    compact
                    title="No upcoming events"
                    action={
                      canManage && (
                        <ButtonLink href="/admin/events/new" variant="pop" className="min-h-10 px-4 text-sm">
                          Create one
                        </ButtonLink>
                      )
                    }
                  />
                ) : (
                  <ul className="divide-y divide-ink/5">
                    {upcoming.map((e) => {
                      const fill = e.capacity ? Math.min(100, Math.round((e.confirmedCount / e.capacity) * 100)) : null;
                      return (
                        <li key={e.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link href={`/admin/events/${e.id}`} className="font-medium hover:underline">{e.title}</Link>
                              <EventStatusBadge status={e.status} className="border px-2 text-xs" />
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-ink-muted">{formatEventDate(e.startsAt, e.endsAt)}</p>
                            <div className="mt-2 flex items-center gap-2">
                              <div className="h-1.5 w-40 rounded-full bg-ink/[0.06]" aria-hidden="true">
                                {fill !== null && <div className="h-full rounded-full bg-g-blue" style={{ width: `${fill}%` }} />}
                              </div>
                              <span className="text-xs text-ink-muted tabular-nums">
                                {e.confirmedCount}
                                {e.capacity ? `/${e.capacity}` : ""} confirmed · {e.waitlisted} waitlisted
                              </span>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <QuickLink href={`/admin/events/${e.id}/registrations`} icon="log" label="Registrations" />
                            <QuickLink href={`/admin/checkin/${e.id}`} icon="scan" label="Scanner" />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section aria-labelledby="my-tasks" className="console-card rounded-2xl border border-ink/10 bg-white">
                <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
                  <h2 id="my-tasks" className="flex items-center gap-2 font-medium">
                    <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-g-green" /> Your tasks
                  </h2>
                  <Link href="/admin/tasks" className="inline-flex min-h-8 items-center text-sm text-ink-muted hover:text-ink">Board →</Link>
                </div>
                {myTasks.length === 0 ? (
                  <EmptyState compact mood="happy" title="Nothing on your plate" />
                ) : (
                  <ul className="divide-y divide-ink/5">
                    {myTasks.map((t) => (
                      <li key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                        <span className={`size-2 shrink-0 rounded-full ${t.status === "doing" ? "bg-g-yellow" : "bg-g-blue"}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{t.title}</span>
                        <span className="font-mono text-[11px] text-ink-muted">{t.assigneeId ? (t.status === "doing" ? "in progress" : "to do") : "unassigned"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {can(viewer.roles, "analytics:read") && (
              <div className="mt-6">
                <ChartCard title="Registrations per week" subtitle="Last 8 weeks" action={<Link href="/admin/analytics" className="inline-flex min-h-8 items-center text-sm text-ink-muted hover:text-ink">Analytics →</Link>}>
                  <ColumnChart
                    label="Registrations per week, last 8 weeks"
                    height={140}
                    data={weeks.map((w) => {
                      const d = WEEK.format(new Date(`${w.week}T00:00:00Z`));
                      return { key: w.week, label: d, value: w.value, tip: `Week of ${d} · ${w.value}` };
                    })}
                  />
                </ChartCard>
              </div>
            )}

            <SystemCheck />
          </>
        );
      }}
    </StaffGate>
  );
}

function QuickLink({ href, icon, label }: { href: string; icon: ConsoleIconName; label: string }) {
  return (
    <Link href={href} title={label} className="grid size-9 place-items-center rounded-lg border border-ink/15 bg-white hover:border-ink/40">
      <CIcon name={icon} size={16} />
      <span className="sr-only">{label}</span>
    </Link>
  );
}
