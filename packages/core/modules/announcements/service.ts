import { and, desc, eq, gt, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { z } from "zod";
import { announcements, users, type Audience } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";

export const TONES = ["info", "celebrate", "urgent"] as const;
export type Tone = (typeof TONES)[number];

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "At least 3 characters").max(120, "Keep it under 120 characters"),
  body: z.string().trim().min(1, "Write something").max(2000, "Keep it under 2000 characters"),
  audience: z.enum(["everyone", "staff"]),
  tone: z.enum(TONES),
  pinned: z.boolean(),
  publish: z.boolean(),
  expiresAt: z.date().nullable(),
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;

/** Published, unexpired announcements this viewer may see. Pinned first, newest next. */
export async function listForViewer(db: DbOrTx, opts: { isStaff: boolean; now: Date; limit?: number }) {
  const audiences: Audience[] = opts.isStaff ? ["everyone", "staff"] : ["everyone"];
  return db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      tone: announcements.tone,
      pinned: announcements.pinned,
      audience: announcements.audience,
      publishedAt: announcements.publishedAt,
    })
    .from(announcements)
    .where(
      and(
        isNotNull(announcements.publishedAt),
        lte(announcements.publishedAt, opts.now),
        or(isNull(announcements.expiresAt), gt(announcements.expiresAt, opts.now)),
        inArray(announcements.audience, audiences),
        // Event announcements live in that event's hub, not the chapter-wide feed.
        isNull(announcements.eventId),
      ),
    )
    .orderBy(desc(announcements.pinned), desc(announcements.publishedAt))
    .limit(opts.limit ?? 10);
}

export async function listAllAnnouncements(db: DbOrTx) {
  return db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      tone: announcements.tone,
      pinned: announcements.pinned,
      audience: announcements.audience,
      publishedAt: announcements.publishedAt,
      expiresAt: announcements.expiresAt,
      createdAt: announcements.createdAt,
      author: users.name,
    })
    .from(announcements)
    .leftJoin(users, eq(users.id, announcements.createdBy))
    .orderBy(desc(announcements.createdAt))
    .limit(100);
}

export async function createAnnouncement(db: Db, actorId: string, input: AnnouncementInput, now = new Date()) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(announcements)
      .values({
        title: input.title,
        body: input.body,
        audience: input.audience,
        tone: input.tone,
        pinned: input.pinned,
        expiresAt: input.expiresAt,
        publishedAt: input.publish ? now : null,
        createdBy: actorId,
      })
      .returning({ id: announcements.id });
    await audit(tx, { actorId, action: "announcements.create", entity: "announcement", entityId: row.id, after: input });
    return row.id;
  });
}

export async function setPublished(db: Db, actorId: string, id: string, publish: boolean, now = new Date()) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(announcements)
      .set({ publishedAt: publish ? now : null })
      .where(eq(announcements.id, id))
      .returning({ id: announcements.id });
    if (row) await audit(tx, { actorId, action: publish ? "announcements.publish" : "announcements.unpublish", entity: "announcement", entityId: id });
    return Boolean(row);
  });
}

export async function deleteAnnouncement(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(announcements).where(eq(announcements.id, id)).returning({ id: announcements.id, title: announcements.title });
    if (row) await audit(tx, { actorId, action: "announcements.delete", entity: "announcement", entityId: id, before: { title: row.title } });
    return Boolean(row);
  });
}
