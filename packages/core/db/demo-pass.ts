/**
 * Gives one LOCAL account some history so GDG Pass and the Console have something to show:
 * check-ins at the seeded past events, certificates, a ticket for the next event,
 * announcements and a few tasks. Run after `npm run db:seed` and after signing in once:
 *
 *   npm run db:demo -- you@example.com
 *
 * Refuses non-local databases. Safe to re-run (it skips what already exists).
 */
import "@gdg/core/db/load-env";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "./schema";
import { newTicketCode, newVerifyCode } from "../lib/codes";

const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1", "::1", "db"].includes(host)) {
  console.error(`Refusing to touch non-local database host "${host}".`);
  process.exit(1);
}

const email = process.argv.slice(2).find((a) => a.includes("@"))?.toLowerCase();
if (!email) {
  console.error("Usage: npm run db:demo -- you@example.com (the account must exist: sign in once first)");
  process.exit(1);
}

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();
  const db = drizzle(client, { schema });
  const { users, events, registrations, certificates, announcements, tasks, userRoles } = schema;
  try {
    const [user] = await db.select().from(users).where(eq(users.email, email!)).limit(1);
    if (!user) throw new Error(`No account for ${email}. Sign in once on /login first.`);
    const now = new Date();

    const past = await db.select().from(events).where(and(lt(events.endsAt, now), eq(events.status, "completed"))).orderBy(asc(events.startsAt));
    for (const e of past) {
      const [reg] = await db
        .insert(registrations)
        .values({
          eventId: e.id,
          userId: user.id,
          status: "confirmed",
          ticketCode: newTicketCode(),
          createdAt: new Date(e.startsAt.getTime() - 10 * 86_400_000), // early bird
          checkedInAt: new Date(e.startsAt.getTime() + 15 * 60_000),
        })
        .onConflictDoNothing()
        .returning({ id: registrations.id });
      if (reg) {
        await db
          .insert(certificates)
          .values({ registrationId: reg.id, verifyCode: newVerifyCode(), kind: e.kind === "hackathon" ? "winner" : "participation" })
          .onConflictDoNothing();
      }
    }

    const [next] = await db.select().from(events).where(and(gte(events.startsAt, now), eq(events.status, "registration_open"))).orderBy(asc(events.startsAt)).limit(1);
    if (next) {
      const added = await db
        .insert(registrations)
        .values({ eventId: next.id, userId: user.id, status: "confirmed", ticketCode: newTicketCode() })
        .onConflictDoNothing()
        .returning({ id: registrations.id });
      // Keep the denormalised seat counter in step, as the real register command does.
      if (added.length) await db.update(events).set({ confirmedCount: sql`${events.confirmedCount} + 1` }).where(eq(events.id, next.id));
    }

    const existing = await db.select({ id: announcements.id }).from(announcements).limit(1);
    if (existing.length === 0) {
      await db.insert(announcements).values([
        {
          title: "Flutter workshop: bring a laptop",
          body: "Install **Flutter** and VS Code before you come. The setup guide is on the [event page](/events/intro-to-flutter). Lab 3 seats only 12, so cancel if you can't make it.",
          tone: "urgent",
          pinned: true,
          publishedAt: now,
          createdBy: user.id,
        },
        {
          title: "Hack the Hills results are in 🎉",
          body: "Congratulations to every team that shipped. Certificates are now in GDG Pass under Certificates.",
          tone: "celebrate",
          publishedAt: new Date(now.getTime() - 2 * 86_400_000),
          createdBy: user.id,
        },
        { title: "Volunteer call for DevFest (draft)", body: "We need 20 volunteers for registration, stage and food.", tone: "info", createdBy: user.id },
      ]);
    }

    const existingTasks = await db.select({ id: tasks.id }).from(tasks).limit(1);
    const staff = await db.select({ userId: userRoles.userId }).from(userRoles).limit(1);
    if (existingTasks.length === 0) {
      await db.insert(tasks).values([
        { title: "Book Lab 3 for the Flutter workshop", status: "done", priority: 1, eventId: next?.id ?? null, assigneeId: staff[0]?.userId ?? null, createdBy: user.id },
        { title: "Print 12 name badges", status: "doing", priority: 2, eventId: next?.id ?? null, assigneeId: staff[0]?.userId ?? null, createdBy: user.id },
        { title: "Post the Study Jam reel on Instagram", status: "todo", priority: 2, createdBy: user.id },
        { title: "Confirm DevFest speakers", status: "todo", priority: 1, dueAt: new Date(now.getTime() + 7 * 86_400_000), createdBy: user.id },
      ]);
    }

    console.log(`✓ Demo history added for ${email}: ${past.length} check-ins${next ? `, a ticket for ${next.title}` : ""}.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
