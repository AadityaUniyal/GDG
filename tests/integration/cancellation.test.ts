/**
 * What happens to tickets when an event is cancelled, has started, or a certificate exists.
 * Regression tests for the 2026-12-19 review: cancelled events kept live tickets, and cancelling one
 * promoted a waitlisted person into a dead event.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { certificates, events, outbox, registrations } from "@gdg/core/db/schema";
import { revokeCertificate, setCertificateKind } from "@gdg/core/modules/certificates/commands";
import { transitionEvent, updateEvent } from "@gdg/core/modules/events/admin-commands";
import { checkIn, undoCheckIn } from "@gdg/core/modules/registrations/checkin";
import { adminCancel, cancel, register } from "@gdg/core/modules/registrations/commands";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

const statusOf = async (id: string) => (await t.db.select({ s: registrations.status }).from(registrations).where(eq(registrations.id, id)))[0].s;
const promotedEmails = async (id: string) =>
  (await t.db.select().from(outbox).where(eq(outbox.topic, "registration.promoted"))).filter((j) => j.payload.registrationId === id);

describe("cancelling an event", () => {
  it("cancels its tickets, keeps check-ins, still emails everyone and zeroes the seat count", async () => {
    const [admin, a, b, c] = await createUsers(t.db, 4);
    const ev = await createEvent(t.db, { capacity: 2, startsAt: new Date(Date.now() - 3_600_000), registrationOpensAt: null });
    // Two seats taken, one on the waitlist; one attendee already checked in.
    const ra = await register(t.db, { eventId: ev.id, userId: a }, new Date(Date.now() - 7_200_000));
    const rb = await register(t.db, { eventId: ev.id, userId: b }, new Date(Date.now() - 7_200_000));
    const rc = await register(t.db, { eventId: ev.id, userId: c }, new Date(Date.now() - 7_200_000));
    expect(rc.outcome).toBe("waitlisted");
    await checkIn(t.db, { eventId: ev.id, ticketCode: ra.ticketCode, staffId: admin });

    const res = await transitionEvent(t.db, admin, ev.id, "cancel");
    expect(res.notified).toBe(3);
    expect(await statusOf(ra.registrationId)).toBe("confirmed"); // was there
    expect(await statusOf(rb.registrationId)).toBe("cancelled");
    expect(await statusOf(rc.registrationId)).toBe("cancelled");
    const [after] = await t.db.select({ n: events.confirmedCount }).from(events).where(eq(events.id, ev.id));
    expect(after.n).toBe(1);

    // A cancelled ticket no longer scans, and nobody gets promoted.
    expect((await checkIn(t.db, { eventId: ev.id, ticketCode: rb.ticketCode, staffId: admin })).outcome).toBe("not_confirmed");
    expect(await promotedEmails(rc.registrationId)).toHaveLength(0);
  });

  it("can't be edited afterwards", async () => {
    const [admin] = await createUsers(t.db, 1);
    const ev = await createEvent(t.db);
    await transitionEvent(t.db, admin, ev.id, "cancel");
    await expect(
      updateEvent(t.db, admin, ev.id, {
        title: ev.title, slug: ev.slug, summary: ev.summary ?? "", bodyMd: "", kind: ev.kind, startsAt: ev.startsAt, endsAt: ev.endsAt,
        venue: "Lab", isOnline: false, meetingUrl: null, externalUrl: null, capacity: 100, waitlistEnabled: true,
        registrationOpensAt: null, registrationClosesAt: null, level: null, topics: [], prepMd: "",
      }),
    ).rejects.toMatchObject({ code: "invalid" });
  });
});

describe("cancelling a registration once the event has started", () => {
  it("members can't; staff can, but nobody is promoted from the waitlist", async () => {
    const [staff, a, b] = await createUsers(t.db, 3);
    const ev = await createEvent(t.db, { capacity: 1 });
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    const rb = await register(t.db, { eventId: ev.id, userId: b });
    expect(rb.outcome).toBe("waitlisted");

    const started = new Date(ev.startsAt.getTime() + 60_000);
    await expect(cancel(t.db, { registrationId: ra.registrationId, userId: a }, started)).rejects.toMatchObject({ code: "not_open" });

    await adminCancel(t.db, { registrationId: ra.registrationId, actorId: staff }, started);
    expect(await statusOf(ra.registrationId)).toBe("cancelled");
    expect(await statusOf(rb.registrationId)).toBe("waitlisted");
    expect(await promotedEmails(rb.registrationId)).toHaveLength(0);
  });

  it("before the start, a member's cancel still hands the seat to the waitlist", async () => {
    const [a, b] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db, { capacity: 1 });
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    const rb = await register(t.db, { eventId: ev.id, userId: b });
    const res = await cancel(t.db, { registrationId: ra.registrationId, userId: a });
    expect(res.promotedRegistrationId).toBe(rb.registrationId);
    expect(await statusOf(rb.registrationId)).toBe("confirmed");
  });
});

describe("registering into an event that was just cancelled", () => {
  it("is refused (re-checked inside the transaction)", async () => {
    const [admin, a] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    await transitionEvent(t.db, admin, ev.id, "cancel");
    await expect(register(t.db, { eventId: ev.id, userId: a })).rejects.toMatchObject({ code: "not_open" });
  });
});

describe("certificates", () => {
  it("a revoked certificate stays revoked when its type is changed, and blocks undoing the check-in", async () => {
    const [staff, a] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    await checkIn(t.db, { eventId: ev.id, ticketCode: ra.ticketCode, staffId: staff });

    const certId = await setCertificateKind(t.db, staff, ra.registrationId, "participation");
    expect(await undoCheckIn(t.db, { registrationId: ra.registrationId, staffId: staff })).toBe("has_certificate");

    await revokeCertificate(t.db, staff, certId, "Duplicate");
    await expect(setCertificateKind(t.db, staff, ra.registrationId, "winner")).rejects.toThrow(/revoked/);
    const [cert] = await t.db.select().from(certificates).where(and(eq(certificates.id, certId)));
    expect(cert.revokedAt).not.toBeNull();
    expect(cert.kind).toBe("participation");

    // Once revoked, the check-in can be undone.
    expect(await undoCheckIn(t.db, { registrationId: ra.registrationId, staffId: staff })).toBe("undone");
    // A second tap changes nothing and says so; another event's scanner can't touch it.
    expect(await undoCheckIn(t.db, { registrationId: ra.registrationId, staffId: staff })).toBe("not_checked_in");
    expect(await undoCheckIn(t.db, { registrationId: ra.registrationId, staffId: staff, eventId: "00000000-0000-0000-0000-000000000000" })).toBe("not_found");
  });
});
