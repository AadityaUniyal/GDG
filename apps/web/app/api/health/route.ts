import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@gdg/core/lib/db";

/** Uptime check target (DESIGN.md §15): 200 only if the database answers. */
export async function GET() {
  await connection();
  const started = performance.now();
  try {
    await db.execute(sql`select 1`);
    return Response.json(
      { status: "ok", db: "ok", latencyMs: Math.round(performance.now() - started) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ status: "degraded", db: "unreachable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
