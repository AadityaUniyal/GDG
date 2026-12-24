/**
 * LOCAL ONLY: a sample event with its hub switched on (open-source look), so /e/sample-hub has something to show.
 * Real events get their hub from the Console: Events › edit › "Event hub", then the event's Hub tab.
 * Its days are placed around today (the event started two days ago), so "today's" banner and a live session appear.
 * Banners, sessions and Meet links are sample data, not the real programme.
 *
 *   npm run db:demo-hub -w @gdg/core -- you@example.com [--organiser]
 *
 * Refuses non-local databases. Re-running replaces the sample event.
 */
import "@gdg/core/db/load-env";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "./schema";
import { newTicketCode } from "../lib/codes";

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

const args = process.argv.slice(2);
const email = args.find((a) => a.includes("@"))?.toLowerCase();
const asOrganiser = args.includes("--organiser");
if (!email) {
  console.error("Usage: npm run db:demo-hub -w @gdg/core -- you@example.com [--organiser]");
  process.exit(1);
}

const SLUG = "sample-hub";
const DAY = 86_400_000;
/** 00:00 IST on the day `offset` days from today, as a UTC instant. */
function istMidnight(offset: number) {
  const ist = new Date(Date.now() + 5.5 * 3_600_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 5.5 * 3_600_000 + offset * DAY);
}
const istDay = (offset: number) => new Date(istMidnight(offset).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

// Sample stages for an eight-day online sprint.
const STAGES: [string, string, schema.PixelMood][] = [
  ["Discover", "Welcome to open source", "happy"],
  ["Prepare", "Set up git and GitHub", "stuck"],
  ["Investigate", "Read a real codebase", "reading"],
  ["Assignment day", "Assignment 1: investigate a project", "typing"],
  ["Build", "Make your first change", "pr-opened"],
  ["Assignment day", "Assignment 2: open a pull request", "typing"],
  ["Technical Session", "Ask anything", "listening"],
  ["Demonstrate", "Show what you built", "celebrate"],
];

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();
  const db = drizzle(client, { schema });
  const { users, events, eventSessions, eventDays, eventStaff, registrations, challenges, announcements } = schema;
  try {
    const [user] = await db.select().from(users).where(eq(users.email, email!)).limit(1);
    if (!user) throw new Error(`No account for ${email}. Sign in once on /login first.`);

    // Replace the previous sample event. Registrations don't cascade, so remove the sample's own first.
    const [old] = await db.select({ id: events.id }).from(events).where(eq(events.slug, SLUG)).limit(1);
    if (old) {
      await db.delete(registrations).where(eq(registrations.eventId, old.id));
      await db.delete(events).where(eq(events.id, old.id));
    }

    const startsAt = istMidnight(-2);
    const [event] = await db
      .insert(events)
      .values({
        slug: SLUG,
        title: "Sample open-source sprint",
        summary: "Sample event for trying the event hub locally (not a real event).",
        kind: "study_jam",
        status: "published",
        publishedAt: new Date(),
        startsAt: new Date(startsAt.getTime() + 18 * 3_600_000),
        endsAt: new Date(istMidnight(5).getTime() + 21 * 3_600_000),
        isOnline: true,
        capacity: 500,
        confirmedCount: 1,
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        theme: { colour: "green", banner: "community", emoji: "", bannerImageUrl: null, skin: "git" },
        features: {
          ...schema.DEFAULT_EVENT_FEATURES,
          hub: true,
          projects: true,
          challenges: true,
          leaderboard: true,
          attendancePoints: 10,
        },
        createdBy: user.id,
      })
      .returning({ id: events.id });

    await db.insert(eventDays).values([
      { eventId: event.id, slot: "before", stage: "Soon", headline: "The sprint starts soon", mood: "happy" },
      ...STAGES.map(([stage, headline, mood], i) => ({
        eventId: event.id,
        slot: "day" as const,
        day: istDay(i - 2),
        stage,
        headline,
        mood,
        bodyMd: "Sample banner text. Organisers write this for each day.",
        ...(i === 2 ? { ctaLabel: "Open the projects", ctaTarget: "https://github.com/explore" } : {}),
      })),
      { eventId: event.id, slot: "after", stage: "Merged", headline: "Thanks for taking part", mood: "celebrate" },
    ]);

    // One evening session per day at 20:00 IST; today's runs now, so the live card shows.
    const now = Date.now();
    await db.insert(eventSessions).values(
      STAGES.map(([stage], i) => {
        const today = i === 2;
        const start = today ? new Date(now - 20 * 60_000) : new Date(istMidnight(i - 2).getTime() + 20 * 3_600_000);
        return {
          eventId: event.id,
          title: `${stage} session`,
          description: "Sample session.",
          startsAt: start,
          endsAt: new Date(start.getTime() + 90 * 60_000),
          // Sample code; one session overrides the event's default link to show the per-session override.
          meetUrl: i === 3 ? "https://meet.google.com/xyz-abcd-efg" : null,
        };
      }),
    );

    await db.insert(challenges).values({
      eventId: event.id,
      title: "Assignment 1: investigate a project",
      bodyMd: "Sample task.",
      points: 100,
      kind: "report",
      opensAt: new Date(now - DAY),
      dueAt: new Date(now + 20 * 3_600_000),
      accepts: ["link", "text"],
      maxAttempts: 3,
      createdBy: user.id,
    });
    await db.insert(announcements).values([
      { title: "Today's session starts at 8 PM", body: "Sample announcement. Keep your laptop charged.", tone: "reminder", eventId: event.id, pinned: true, publishedAt: new Date(now - 3_600_000), createdBy: user.id },
      { title: "Welcome to the sprint", body: "Sample announcement from the organisers.", tone: "celebrate", eventId: event.id, publishedAt: new Date(now - 2 * DAY), createdBy: user.id },
    ]);

    await db.insert(registrations).values({ eventId: event.id, userId: user.id, status: "confirmed", ticketCode: newTicketCode() });
    if (asOrganiser) await db.insert(eventStaff).values({ eventId: event.id, userId: user.id, role: "organiser", grantedBy: user.id });
    console.log(`✓ /e/${SLUG} ready for ${email}${asOrganiser ? " (organiser)" : ""}`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
