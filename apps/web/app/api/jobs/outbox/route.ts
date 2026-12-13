import { timingSafeEqual } from "node:crypto";
import { db } from "@gdg/core/lib/db";
import { mailerFromEnv } from "@gdg/core/lib/mail";
import { drainOutbox } from "@gdg/core/modules/notifications";

/**
 * Cron target: `curl -X POST -H "Authorization: Bearer $JOBS_SECRET" https://…/api/jobs/outbox`
 * every minute (systemd timer on the server). Safe to call often and in parallel.
 */
export async function POST(request: Request) {
  const secret = process.env.JOBS_SECRET ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = secret.length >= 32 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new Response("Unauthorized", { status: 401 });

  const result = await drainOutbox(db, mailerFromEnv(), { batch: 50 });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
