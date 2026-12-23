/**
 * Long-running outbox worker for local development (`npm run jobs:outbox`) or a server
 * without cron. Polls every 15 s; stops cleanly on Ctrl+C / SIGTERM.
 * In production the systemd timer calling /api/jobs/outbox does the same job.
 */
import "@gdg/core/db/load-env";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../db/schema";
import { withExplicitSslMode } from "../lib/db/ssl";
import { mailerFromEnv } from "../lib/mail";
import { drainOutbox } from "../modules/notifications/outbox-worker";
import { enqueueDueReminders } from "../modules/notifications/reminders";

const pool = new Pool({ connectionString: withExplicitSslMode(process.env.DATABASE_URL), max: 1 });
const db = drizzle(pool, { schema });
const mailer = mailerFromEnv();
let stopping = false;

async function loop() {
  console.log(`outbox worker started (transport: ${mailer.name})`);
  while (!stopping) {
    try {
      const queued = await enqueueDueReminders(db, new Date());
      if (queued) console.log(new Date().toISOString(), `reminders checked: ${queued} due`);
      const r = await drainOutbox(db, mailer);
      if (r.claimed) console.log(new Date().toISOString(), r);
      if (r.claimed === 25) continue; // more waiting: go again immediately
    } catch (err) {
      console.error("drain failed", err);
    }
    await new Promise((res) => setTimeout(res, 15_000));
  }
  await pool.end();
}

for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => (stopping = true));
void loop();
