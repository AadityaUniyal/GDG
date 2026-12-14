/**
 * Test database. Two modes:
 *  - TEST_DATABASE_URL set (CI): a real PostgreSQL server, so concurrent transactions really race.
 *    Each test file gets its own database (gdg_test_*), because Vitest runs files in parallel and a shared
 *    database would be wiped by one file while another is using it. They are not dropped: the CI Postgres
 *    container is thrown away after the job, and a forced drop killed still-open connections, which Vitest
 *    reported as an unhandled error. The role in the URL needs CREATEDB. Never point it at a server you care about.
 *  - Otherwise: in-process PGlite (real Postgres compiled to WASM). Same SQL and constraints;
 *    transactions are serialised, so it checks correctness but not lock contention.
 */
import { fileURLToPath } from "node:url";
import type { Db } from "@gdg/core/lib/db/types";
import * as schema from "@gdg/core/db/schema";

const MIGRATIONS = fileURLToPath(new URL("../../packages/core/db/migrations", import.meta.url));

export type TestDb = { db: Db; mode: "postgres" | "pglite"; close: () => Promise<void> };

export async function createTestDb(): Promise<TestDb> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    const { Client, Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    // Letters, digits and underscores only, so it is safe to put in the statement.
    const name = `gdg_test_${process.pid}_${Math.random().toString(36).slice(2, 10)}`;
    const admin = new Client({ connectionString: url });
    await admin.connect();
    try {
      await admin.query(`create database "${name}"`);
    } finally {
      await admin.end();
    }
    const own = new URL(url);
    own.pathname = `/${name}`;
    const pool = new Pool({ connectionString: own.toString(), max: 20 });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return { db: db as unknown as Db, mode: "postgres", close: () => pool.end() };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as Db, mode: "pglite", close: () => client.close() };
}

let counter = 0;
export async function createUsers(db: Db, n: number) {
  const rows = Array.from({ length: n }, () => {
    counter += 1;
    const id = `test-user-${counter}-${Math.random().toString(36).slice(2, 8)}`;
    return { id, name: `Test User ${counter}`, email: `${id}@example.com` };
  });
  await db.insert(schema.users).values(rows);
  return rows.map((r) => r.id);
}

export async function createEvent(db: Db, overrides: Partial<typeof schema.events.$inferInsert> = {}) {
  const now = Date.now();
  const [event] = await db
    .insert(schema.events)
    .values({
      slug: `test-event-${now}-${Math.random().toString(36).slice(2, 8)}`,
      title: "Test event",
      summary: "A test event",
      kind: "workshop",
      status: "registration_open",
      startsAt: new Date(now + 7 * 86_400_000),
      endsAt: new Date(now + 7 * 86_400_000 + 3 * 3_600_000),
      capacity: 50,
      ...overrides,
    })
    .returning();
  return event;
}
