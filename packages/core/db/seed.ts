/**
 * Fills a LOCAL database with sample data so every page has something to show.
 * All people and emails are fictional (example.com). Refuses to run against non-local hosts.
 */
import "@gdg/core/db/load-env";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "./schema";
import { academicTerm } from "../modules/members/terms";
import { newTicketCode } from "../lib/codes";
import type { EventBanner, EventColour, EventTheme } from "./schema/event-settings";

const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1", "::1", "db"].includes(host) && !process.argv.includes("--force")) {
  console.error(`Refusing to seed non-local database host "${host}". Pass --force if you really mean it.`);
  process.exit(1);
}

const DAY = 86_400_000;
/** A date `days` from today at `hourIst`:00 India Standard Time (UTC+5:30). */
const at = (days: number, hourIst: number) => {
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(hourIst, 0, 0, 0);
  return new Date(d.getTime() - 330 * 60_000);
};

/** A cover theme for a sample event, so the event cards show their art. */
const look = (colour: EventColour, banner: EventBanner, emoji: string): EventTheme => ({ colour, banner, emoji, bannerImageUrl: null, skin: "gdg" });

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();
  const db = drizzle(client, { schema });

  await db.execute(sql`truncate table
    audit_log, outbox, certificates, registrations, hack_teams, session_speakers, event_sessions,
    speakers, events, tenures, user_roles, profiles, auth_verifications, auth_accounts, auth_sessions, users
    restart identity cascade`);

  // The chapter's organizers, as announced on @gdg.geu ("Welcome to the Team!", Oct 2026).
  // Their emails below are placeholders; real accounts are linked when they sign in.
  const people = [
    { name: "Aaditya Uniyal", title: "Student Organiser", domain: "leadership", role: "lead" },
    { name: "Rachna Bhandari", title: "Student Organiser", domain: "leadership", role: "lead" },
    { name: "Riya Bisht", title: "Student Organiser", domain: "leadership", role: "lead" },
  ] as const;

  const userRows = people.map((p) => ({
    id: randomUUID(),
    name: p.name,
    email: `${p.name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@example.com`,
    emailVerified: true,
  }));
  const members = Array.from({ length: 40 }, (_, i) => ({
    id: randomUUID(),
    name: `Sample Member ${i + 1}`,
    email: `member${i + 1}@example.com`,
    emailVerified: true,
  }));
  await db.insert(schema.users).values([...userRows, ...members]);
  await db.insert(schema.userRoles).values([
    ...[...userRows, ...members].map((u) => ({ userId: u.id, role: "member" as const })),
    ...people.map((p, i) => ({ userId: userRows[i].id, role: p.role })),
  ]);

  const term = academicTerm(new Date());
  await db.insert(schema.tenures).values(
    people.map((p, i) => ({ userId: userRows[i].id, title: p.title, domain: p.domain, term, sortOrder: i })),
  );

  const form: schema.FormQuestion[] = [
    { id: "year", label: "Year of study", type: "select", required: true, options: ["1st", "2nd", "3rd", "4th", "Other"] },
    { id: "github", label: "GitHub profile", type: "url", required: false },
    { id: "coc", label: "I agree to the Code of Conduct", type: "checkbox", required: true },
  ];

  const [flutter, devfest, jam, past1, past2] = await db
    .insert(schema.events)
    .values([
      {
        slug: "intro-to-flutter", title: "Intro to Flutter", kind: "workshop", status: "registration_open",
        summary: "Build your first cross-platform app in an afternoon. Bring a laptop with Flutter installed.",
        bodyMd: "We'll go from `flutter create` to a working app with navigation and state.\nNo prior mobile experience needed.",
        startsAt: at(9, 10), endsAt: at(9, 13), venue: "CSIT Block, Lab 3", capacity: 12, registrationForm: form,
        theme: look("blue", "upcoming", "🚀"),
      },
      {
        slug: "devfest-geu-2027", title: "DevFest GEU 2027", kind: "devfest", status: "published",
        summary: "Our flagship community conference: talks, workshops and a build challenge.",
        startsAt: at(40, 9), endsAt: at(40, 18), venue: "Main Auditorium", capacity: 600,
        registrationOpensAt: at(10, 18), registrationForm: form,
        theme: look("green", "celebrate", "🎉"),
      },
      {
        slug: "gen-ai-study-jam", title: "Gen AI Study Jam", kind: "study_jam", status: "registration_open",
        summary: "A four-week online cohort working through a generative AI learning path together.",
        startsAt: at(14, 18), endsAt: at(14, 20), isOnline: true, capacity: null, registrationForm: form,
        theme: look("yellow", "agenda", "✨"),
      },
      {
        slug: "web-dev-bootcamp", title: "Web Dev Bootcamp", kind: "workshop", status: "completed",
        summary: "HTML, CSS and JavaScript fundamentals over two evenings.",
        startsAt: at(-30, 17), endsAt: at(-30, 20), venue: "CSIT Block, Lab 1", capacity: 80,
        theme: look("blue", "join", ""),
      },
      {
        slug: "hack-the-hills", title: "Hack the Hills", kind: "hackathon", status: "completed",
        summary: "A 24-hour hackathon on problems from Uttarakhand.",
        startsAt: at(-60, 10), endsAt: at(-59, 10), venue: "Innovation Hub", capacity: 200, teamMin: 2, teamMax: 4,
        theme: look("red", "community", "🏔️"),
      },
    ])
    .returning({ id: schema.events.id });

  const [speaker] = await db
    .insert(schema.speakers)
    .values({ name: "Sample Speaker", title: "Developer Relations Engineer", org: "Example Org" })
    .returning({ id: schema.speakers.id });
  const sessions = await db
    .insert(schema.eventSessions)
    .values([
      { eventId: flutter.id, title: "Setup & Dart crash course", startsAt: at(9, 10), endsAt: at(9, 11) },
      { eventId: flutter.id, title: "Build: an events app with Flutter", startsAt: at(9, 11), endsAt: at(9, 13) },
    ])
    .returning({ id: schema.eventSessions.id });
  await db.insert(schema.sessionSpeakers).values(sessions.map((s) => ({ sessionId: s.id, speakerId: speaker.id })));

  // 10 of 12 Flutter seats taken, so the "seats left" meter and waitlist are easy to try.
  const flutterRegs = members.slice(0, 10).map((m) => ({
    eventId: flutter.id, userId: m.id, status: "confirmed" as const, ticketCode: newTicketCode(),
    answers: { year: "2nd", coc: true },
  }));
  // Past events: confirmed + checked in, so home-page stats are non-zero.
  const pastRegs = [past1, past2].flatMap((ev) =>
    members.slice(0, 25).map((m, i) => ({
      eventId: ev.id, userId: m.id, status: "confirmed" as const, ticketCode: newTicketCode(),
      checkedInAt: i < 20 ? new Date(Date.now() - 31 * DAY) : null,
    })),
  );
  await db.insert(schema.registrations).values([...flutterRegs, ...pastRegs]);
  await db.execute(sql`update events e set confirmed_count =
    (select count(*) from registrations r where r.event_id = e.id and r.status = 'confirmed')`);

  void devfest;
  void jam;
  await client.end();
  console.log(`✓ seeded ${userRows.length + members.length} users, 5 events, team for ${term}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
