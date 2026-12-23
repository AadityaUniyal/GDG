import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@gdg/core/db/schema";
import { withExplicitSslMode } from "./ssl";
import type { Db } from "./types";

/**
 * One pool per server instance. Keep it small: in serverless hosting every instance has
 * its own pool, so connect through the provider's transaction-mode pooler (DESIGN.md §13.3).
 */
function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local (see CONTRIBUTING.md).");
  }
  // Neon's transaction pooler (a "-pooler" host) rejects startup parameters, so pooled connections get the
  // same timeouts from role defaults set on the database (ALTER ROLE ... SET; docs/DEPLOY.md) instead.
  const pooled = /-pooler\./.test(new URL(connectionString).hostname);
  const pool = new Pool({
    connectionString: withExplicitSslMode(connectionString),
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    // Kill runaway queries and forgotten transactions (DESIGN.md §13.2).
    ...(pooled ? {} : { options: "-c statement_timeout=5000 -c idle_in_transaction_session_timeout=10000" }),
  });
  // Vercel pauses idle function instances, and idle timers stop while paused, so a connection could outlive its
  // socket and the next query would hang on it (seen live: 10-22 s first loads). This closes idle connections
  // before the pause. It does nothing outside Vercel (local dev, tests, scripts).
  attachDatabasePool(pool);
  if (process.env.VERCEL) logConnections(pool);
  return pool;
}

/**
 * Timing lines for the slow-first-load investigation (apps/web/instrumentation.ts): when this instance opens and
 * closes database connections, and how long opening one took. Only on Vercel; remove with the boot line.
 */
function logConnections(pool: Pool) {
  const since = () => Math.round(process.uptime() * 1000);
  type Connect = (...args: unknown[]) => unknown;
  const target = pool as unknown as { connect: Connect };
  const origConnect = target.connect.bind(pool);
  let opening = 0;
  pool.on("connect", () => console.log(`[perf] db-connect ${JSON.stringify({ tookMs: opening ? Date.now() - opening : null, uptimeMs: since() })}`));
  pool.on("remove", () => console.log(`[perf] db-close ${JSON.stringify({ uptimeMs: since() })}`));
  pool.on("error", (err) => console.error(`[perf] db-error ${JSON.stringify({ message: err.message, uptimeMs: since() })}`));
  // Remember when a checkout starts while no idle connection is waiting, i.e. when the pool has to open a new one.
  // Every argument passes straight through: pool.query() itself calls connect() with a callback.
  target.connect = (...args: unknown[]) => {
    if (pool.idleCount === 0) opening = Date.now();
    return origConnect(...args);
  };
}

// Reuse across hot reloads in development; create lazily so importing a module that
// references `db` (e.g. in unit tests) doesn't require a database.
const globalForDb = globalThis as unknown as { __gdgPool?: Pool; __gdgDb?: Db };

export function getPool(): Pool {
  globalForDb.__gdgPool ??= createPool();
  return globalForDb.__gdgPool;
}

function getDb(): Db {
  globalForDb.__gdgDb ??= drizzle(getPool(), { schema });
  return globalForDb.__gdgDb;
}

export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = real[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(real) : value;
  },
});
