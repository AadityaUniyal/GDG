/**
 * Two-step registration: an event with an interest form (step 1, e.g. a Google Form into the WhatsApp group) only
 * takes portal registrations (step 2) from people who confirm they filled it. The group link reaches confirmed
 * pass holders only.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { register } from "@gdg/core/modules/registrations/commands";
import { getMyRegistration } from "@gdg/core/modules/registrations/queries";
import { RegistrationError } from "@gdg/core/modules/registrations/errors";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

describe("interest form first", () => {
  it("refuses a portal registration without the tick, records the tick, and shows the group only to a confirmed pass", async () => {
    const event = await createEvent(t.db, { interestFormUrl: "https://forms.gle/example", communityUrl: "https://chat.whatsapp.com/example", capacity: 1 });
    const [skipped, filled, late] = await createUsers(t.db, 3);

    await expect(register(t.db, { eventId: event.id, userId: skipped })).rejects.toMatchObject({ code: "form_first" });
    await expect(register(t.db, { eventId: event.id, userId: skipped })).rejects.toBeInstanceOf(RegistrationError);

    const ok = await register(t.db, { eventId: event.id, userId: filled, formDone: true });
    expect(ok.outcome).toBe("confirmed");
    const mine = await getMyRegistration(t.db, event.id, filled);
    expect(mine?.communityUrl).toBe("https://chat.whatsapp.com/example");

    // Full, so the next person waits: no group link for a waitlist place.
    const wait = await register(t.db, { eventId: event.id, userId: late, formDone: true });
    expect(wait.outcome).toBe("waitlisted");
    expect((await getMyRegistration(t.db, event.id, late))?.communityUrl).toBeNull();
  });

  it("leaves events without an interest form as they were", async () => {
    const event = await createEvent(t.db);
    const [u] = await createUsers(t.db, 1);
    expect((await register(t.db, { eventId: event.id, userId: u })).outcome).toBe("confirmed");
  });
});
