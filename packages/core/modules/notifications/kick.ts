import "server-only";
import { after } from "next/server";
import { db } from "@gdg/core/lib/db";
import { mailerFromEnv } from "@gdg/core/lib/mail";
import { drainOutbox } from "./outbox-worker";

/**
 * Sends queued emails right after the response is delivered, so people get their
 * confirmation within seconds. The cron-driven /api/jobs/outbox call is the safety net
 * for anything this misses (crash, deploy, provider outage).
 */
export function kickOutbox() {
  after(async () => {
    try {
      await drainOutbox(db, mailerFromEnv(), { batch: 10 });
    } catch (err) {
      console.error("outbox kick failed (cron will retry)", err);
    }
  });
}
