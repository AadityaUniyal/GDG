/**
 * Applies pending migrations from db/migrations. Run as a release step before deploying
 * new code (DESIGN.md §19.3), never from the running app.
 */
import "@gdg/core/db/load-env";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { withExplicitSslMode } from "../lib/db/ssl";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (copy .env.example to .env).");
  const client = new Client({ connectionString: withExplicitSslMode(url) });
  await client.connect();
  try {
    await client.query("set lock_timeout = '3s'");
    await migrate(drizzle(client), { migrationsFolder: "db/migrations" });
    console.log("✓ migrations applied");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
