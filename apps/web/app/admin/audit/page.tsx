import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { StaffGate } from "@/components/admin/staff-gate";
import { db } from "@gdg/core/lib/db";
import { listAuditLog } from "@gdg/core/modules/events";

export const metadata: Metadata = { title: "Audit log" };

const dt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

const compact = (v: unknown) => (v === null || v === undefined ? "" : JSON.stringify(v).slice(0, 160));

export default function AuditPage() {
  return (
    <Suspense fallback={<p aria-busy="true">Loading…</p>}>
      <Log />
    </Suspense>
  );
}

async function Log() {
  await connection();
  return (
    <StaffGate permission="audit:read" next="/admin/audit">
      {async () => {
        const rows = await listAuditLog(db, { limit: 300 });
        return (
          <>
            <h1 className="text-4xl font-medium">Audit log</h1>
            <p className="mt-2 text-ink-muted">Every admin change and every data export, newest first. Rows can&apos;t be edited.</p>
            <div className="mt-6 console-card overflow-x-auto rounded-[var(--radius-tile)] border-2 border-ink bg-white">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-off-white font-mono text-xs uppercase">
                  <tr>
                    <th scope="col" className="p-3">When (IST)</th>
                    <th scope="col" className="p-3">Who</th>
                    <th scope="col" className="p-3">Action</th>
                    <th scope="col" className="p-3">Target</th>
                    <th scope="col" className="p-3">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t-2 border-off-white align-top">
                      <td className="p-3 whitespace-nowrap font-mono text-xs">{dt.format(r.at)}</td>
                      <td className="p-3">{r.actorName ?? <span className="text-ink-muted">system</span>}</td>
                      <td className="p-3 font-mono text-xs">{r.action}</td>
                      <td className="p-3 font-mono text-xs">{r.entity}:{r.entityId.slice(0, 8)}</td>
                      <td className="p-3 font-mono text-xs break-all">
                        {r.before !== null && <span className="text-g-red-text">{compact(r.before)} </span>}
                        {r.after !== null && <span className="text-g-green-text">{compact(r.after)}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        );
      }}
    </StaffGate>
  );
}
