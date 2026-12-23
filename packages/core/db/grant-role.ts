/**
 * Grants (or revokes) a role from the command line. Used to bootstrap the first admin on a new
 * database, and as a break-glass tool. Day-to-day role changes happen in /admin/team (audited).
 *
 *   npm run grant -- someone@example.com admin
 *   npm run grant -- someone@example.com core --revoke
 */
import "@gdg/core/db/load-env";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import { withExplicitSslMode } from "../lib/db/ssl";
import * as schema from "./schema";

async function main() {
  const [email, role] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const revoke = process.argv.includes("--revoke");
  const roles = schema.roleEnum.enumValues as readonly string[];
  if (!email || !role || !roles.includes(role)) {
    console.error(`Usage: npm run grant -- <email> <${roles.join("|")}> [--revoke]`);
    process.exit(1);
  }

  const client = new Client({ connectionString: withExplicitSslMode(process.env.DATABASE_URL) });
  await client.connect();
  try {
    const db = drizzle(client, { schema });
    const [user] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email.toLowerCase()))
      .limit(1);
    if (!user) throw new Error(`No user with email ${email}. They must sign in once first.`);

    const r = role as schema.Role;
    await db.transaction(async (tx) => {
      if (revoke) {
        await tx.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, user.id), eq(schema.userRoles.role, r)));
      } else {
        await tx.insert(schema.userRoles).values({ userId: user.id, role: r }).onConflictDoNothing();
      }
      await tx.insert(schema.auditLog).values({
        actorId: null,
        action: revoke ? "role.revoke" : "role.grant",
        entity: "user",
        entityId: user.id,
        after: { role: r, via: "cli" },
      });
    });
    console.log(`✓ ${revoke ? "revoked" : "granted"} ${r} ${revoke ? "from" : "to"} ${email}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
