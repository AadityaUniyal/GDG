import { sql } from "drizzle-orm";
import { registrations } from "@gdg/core/db/schema";
import { COUNTED_MARK } from "@gdg/core/modules/registrations/attended";

/**
 * Who has earned a certificate for their event, as a condition on `registrations`:
 * - in person: checked in at the door (unchanged);
 * - online: a confirmed pass, present at every session of the event (a verified join or the team's mark), and an
 *   accepted submission for every task the organisers scheduled (drafts don't count). ZERO2PR: all 6 sessions and both
 *   assignments plus the showcase.
 * One definition, used for listing, issuing and setting a certificate type.
 */
export const earnedCertificate = sql`(
  ${registrations.checkedInAt} is not null
  or (
    ${registrations.status} = 'confirmed'
    and exists (select 1 from "events" e where e.id = ${registrations.eventId} and e.is_online)
    and exists (select 1 from "event_sessions" s where s.event_id = ${registrations.eventId})
    and not exists (
      select 1 from "event_sessions" s
      where s.event_id = ${registrations.eventId}
        and not exists (select 1 from "session_attendance" a where a.session_id = s.id and a.registration_id = ${registrations.id} and ${sql.raw(COUNTED_MARK)})
    )
    and not exists (
      select 1 from "challenges" c
      where c.event_id = ${registrations.eventId} and c.opens_at is not null
        and not exists (
          select 1 from "submissions" sb where sb.challenge_id = c.id and sb.user_id = ${registrations.userId} and sb.status = 'accepted'
        )
    )
  )
)`;
