import { sql } from "drizzle-orm";
import { registrations } from "@gdg/core/db/schema";

/**
 * Which session marks count, for a `session_attendance` row aliased `a`: a verified join (the pass check on the way
 * into the call) or the team's own mark. A bare self-mark from before the pass check doesn't.
 */
export const COUNTED_MARK = `(a.verified_at is not null or a.by = 'organiser')`;

/**
 * "Was at the event", one definition for GDG Pass, XP, feedback and reports, as a condition on `registrations`:
 * checked in at the door, or present at one or more of the event's sessions online. (Certificates ask for more: see
 * certificates/eligibility.ts.)
 */
export const attendedEvent = sql`(
  ${registrations.checkedInAt} is not null
  or exists (select 1 from "session_attendance" a where a.registration_id = ${registrations.id} and ${sql.raw(COUNTED_MARK)})
)`;
