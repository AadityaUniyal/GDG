/** Event resources: slides, repos and recordings attached to an event. Staff add them; anyone can see them once the event is public. */
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { eventResources, events, RESOURCE_KINDS } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";

export const MAX_RESOURCES = 20;

export const resourceInputSchema = z.object({
  kind: z.enum(RESOURCE_KINDS),
  title: z.string().trim().min(2, "Give it a short title").max(120),
  url: z.url({ protocol: /^https?$/, message: "Use a full https:// link" }),
});
export type ResourceInput = z.output<typeof resourceInputSchema>;

export class ResourceError extends Error {}

export async function listResources(db: DbOrTx, eventId: string) {
  return db
    .select({ id: eventResources.id, kind: eventResources.kind, title: eventResources.title, url: eventResources.url })
    .from(eventResources)
    .where(eq(eventResources.eventId, eventId))
    .orderBy(asc(eventResources.sortOrder), asc(eventResources.createdAt));
}

/** Public read: only for events that are not drafts. */
export async function listPublicResources(db: DbOrTx, eventId: string) {
  return db
    .select({ id: eventResources.id, kind: eventResources.kind, title: eventResources.title, url: eventResources.url })
    .from(eventResources)
    .innerJoin(events, eq(events.id, eventResources.eventId))
    .where(and(eq(eventResources.eventId, eventId), ne(events.status, "draft")))
    .orderBy(asc(eventResources.sortOrder), asc(eventResources.createdAt));
}

export async function addResource(db: Db, actorId: string, eventId: string, input: ResourceInput) {
  return db.transaction(async (tx) => {
    const [event] = await tx.select({ id: events.id, slug: events.slug }).from(events).where(eq(events.id, eventId)).for("update").limit(1);
    if (!event) throw new ResourceError("Event not found");
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(eventResources)
      .where(eq(eventResources.eventId, eventId));
    if (n >= MAX_RESOURCES) throw new ResourceError(`An event can have at most ${MAX_RESOURCES} resources`);
    const [row] = await tx
      .insert(eventResources)
      .values({ eventId, ...input, sortOrder: n, createdBy: actorId })
      .returning({ id: eventResources.id });
    await audit(tx, { actorId, action: "event.resource.add", entity: "event", entityId: eventId, after: input });
    return { id: row.id, slug: event.slug };
  });
}

export async function removeResource(db: Db, actorId: string, eventId: string, resourceId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(eventResources)
      .where(and(eq(eventResources.id, resourceId), eq(eventResources.eventId, eventId)))
      .returning({ title: eventResources.title, url: eventResources.url });
    if (!row) throw new ResourceError("That resource was already removed");
    const [event] = await tx.select({ slug: events.slug }).from(events).where(eq(events.id, eventId)).limit(1);
    await audit(tx, { actorId, action: "event.resource.remove", entity: "event", entityId: eventId, before: row });
    return { slug: event?.slug ?? "" };
  });
}
