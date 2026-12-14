import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { profiles } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";

function hostOf(v: string): string | null {
  try {
    return new URL(v).hostname;
  } catch {
    return null;
  }
}

const optionalUrl = (host: RegExp, label: string) =>
  z
    .string()
    .trim()
    .max(200)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || (/^https:\/\//.test(v) && host.test(hostOf(v) ?? "")), `Use a full https:// ${label} link`)
    .nullable();

export const profileSchema = z.object({
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^[a-z0-9][a-z0-9-]{1,38}$/.test(v), "2–39 letters, numbers or dashes, starting with a letter or number")
    .nullable(),
  program: z.string().trim().max(80).transform((v) => v || null).nullable(),
  gradYear: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 2000 && v <= 2100), "Enter a year like 2027")
    .nullable(),
  bio: z.string().trim().max(500, "Keep your bio under 500 characters").transform((v) => v || null).nullable(),
  githubUrl: optionalUrl(/(^|\.)github\.com$/, "GitHub"),
  linkedinUrl: optionalUrl(/(^|\.)linkedin\.com$/, "LinkedIn"),
  websiteUrl: optionalUrl(/./, "website"),
  isPublic: z.boolean(),
  webProfile: z.boolean().default(false),
  openToTeam: z.boolean().default(false),
  skills: z
    .string()
    .default("")
    .transform((v) => {
      const seen = new Set<string>();
      return v
        .split(",")
        .map((t) => t.trim().replace(/\s+/g, " "))
        .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
    })
    .pipe(z.array(z.string().max(30, "Keep each skill under 30 characters")).max(10, "Up to 10 skills")),
})
  .refine((p) => !p.webProfile || p.handle, { path: ["webProfile"], message: "Pick a handle first: your public page lives at /u/your-handle" });
export type ProfileInput = z.infer<typeof profileSchema>;

export async function getProfile(db: DbOrTx, userId: string) {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row ?? null;
}

export async function upsertProfile(db: DbOrTx, userId: string, input: ProfileInput) {
  if (input.handle) {
    const [taken] = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(eq(profiles.handle, input.handle), ne(profiles.userId, userId)))
      .limit(1);
    if (taken) throw new UserFacingError(`@${input.handle} is taken. Try another handle.`);
  }
  await db
    .insert(profiles)
    .values({ userId, ...input })
    .onConflictDoUpdate({ target: profiles.userId, set: { ...input } });
}

/** How complete a profile is, 0..100, and the next thing to fill in. */
export function profileCompleteness(p: Partial<ProfileInput> | null): { percent: number; next: string | null } {
  const checks: [boolean, string][] = [
    [Boolean(p?.handle), "Pick a handle"],
    [Boolean(p?.program), "Add your programme"],
    [Boolean(p?.gradYear), "Add your graduation year"],
    [Boolean(p?.bio), "Write a short bio"],
    [Boolean(p?.githubUrl), "Link your GitHub"],
    [Boolean(p?.linkedinUrl || p?.websiteUrl), "Link LinkedIn or a website"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), next: checks.find(([ok]) => !ok)?.[1] ?? null };
}
