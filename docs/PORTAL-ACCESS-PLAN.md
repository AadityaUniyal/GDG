# Portal access, GDG Pass and records: audit and plan

Audited on 26 Dec 2026 against the local code (main at f5fb194 plus the uncommitted hub work) and the live site
(signed out). Nothing has been changed yet. File references are relative to the repo root.

## What happens today

| Step | Today | Where |
|---|---|---|
| Home page event card | Links straight into the hub (`/e/zero2pr`) or the event page | `apps/web/app/(site)/page.tsx` |
| Event page, signed out | Full description, agenda with speakers, prep list, resources (slides, code, recordings), plus a "Enter the hub" button | `apps/web/app/(site)/events/[slug]/page.tsx` |
| Hub, signed out | The "lobby": the whole 8-day journey with every session's title, time and description, the full About text, seats | `apps/web/components/hub/lobby.tsx` |
| Hub inside (tasks, points, leaderboard) | Only confirmed participants and staff. Outsiders always get the lobby | `apps/web/lib/hub.ts` |
| Register | Needs Google sign-in. Creates one `registrations` row per person per event with a random 26-character `ticket_code` | `packages/core/modules/registrations/commands.ts` |
| GDG Pass | The ticket page shows a QR of that code with the person's name printed under it | `apps/web/app/app/tickets/[id]/page.tsx` |
| Pass is checked | Only at an in-person door scan by a volunteer | `packages/core/modules/registrations/checkin.ts` |
| Join an online session | `/e/<slug>/join` checks sign-in, confirmed registration and the time window, then redirects to the raw Meet link. No pass check, and nothing is recorded | `apps/web/app/e/[slug]/join/route.ts` |
| Attendance online | "I'm here" button, self-reported | `packages/core/modules/hub/attendance.ts` |
| Certificates | Only for registrations with a door check-in | `packages/core/modules/certificates/commands.ts` |

## What's wrong

1. **Visitors see the whole event.** The event page and the hub lobby show the full schedule, every session's
   description, resources and recordings to anyone, signed in or not. You want the event listed publicly but its
   content visible only after registering.
2. **The raw meeting link leaks.** The ticket page shows `events.meeting_url` to any confirmed person at any time,
   skipping the join route's time window. Once anyone has the raw Meet link they can forward it.
3. **The GDG Pass isn't used online.** Nothing checks the pass before a meeting, task or certificate. For an online
   event the pass does nothing.
4. **Online participants can't get certificates.** Certificates need a door check-in, which online events don't have.
   ZERO2PR is online and promises certificates at the finale on 10 Jan, so this blocks it unless fixed.
5. **"Event head" is chapter-wide, not per event.** The global `event_head`, `core`, `lead` and `admin` roles all count
   as staff on every event. Per-event organisers exist (`event_staff`) but:
   - the person who creates an event is not added as its organiser;
   - an organiser gets no Console access for their own event (registrations, check-in, certificates);
   - any organiser can remove another organiser;
   - a mentor who is also registered could review their own submission (no check found).
6. **Records don't hang together.** One `users` table holds everyone (that part is right), but:
   - submissions and points are keyed by user, not by registration, so cancelling a registration leaves points behind;
   - an event with registrations can't be deleted, while an event without them deletes all its hub data;
   - soft-deleted users (`users.deleted_at`) can still sign in;
   - some links across events (attendance, task → project, feedback) are checked only in code, not in the database;
   - there's no one place in the Console that shows a person's whole record across events.

## One record per person, not a separate admin database

You asked for admins and event leads to have their own records, separate from participants. I'd advise against a
separate admin database or table: the same person is often a participant in one event and an organiser in another,
and two copies of a person drift apart (name changes, deletions, two logins). The standard design, and what the
portal already has, is one identity per person with roles attached:

- `users`: who the person is (one row, used by both sides);
- `user_roles`: chapter-wide staff roles (lead, admin, core…);
- `event_staff`: per-event roles (organiser, mentor), the "event admin" record;
- `registrations`: the per-event participant record and pass;
- everything else (attendance, submissions, points, certificates) hangs off those.

What's missing is not a second database but the scoping and the views: an organiser should get a Console scoped to
their events, and the Console should show one page per person with everything connected to them.

## Plan

### Phase 1: access and the pass (before ZERO2PR starts on 3 Jan)

1. **Public pages become a teaser.** Signed-out and unregistered visitors see the title, dates, a short summary, format
   (online), level and topics, seats left and the register button. The journey, session descriptions, About text,
   prep list and resources show only to confirmed participants and staff. Search engines still get the basic event
   data.
2. **No raw meeting links anywhere.** The ticket page links to `/e/<slug>/join` instead of the Meet URL. Every Join
   button already goes through that route.
3. **"Verify your GDG Pass" before joining.** `/e/<slug>/join` shows a check screen first:
   - the signed-in person's name, photo and pass code, checked server-side against their confirmed registration for
     this event;
   - pressing "Verify and join" records the join (person, session, time) and then opens the call;
   - the organiser sees a live "Verified for this session" list (names and pass codes) in the hub, to admit people
     from Meet's waiting room.
   Honest limit: the website can't stop someone who already has the raw Meet link. The real gate is Meet's own setting
   ("host must let people in" / restricted access) plus the verified list. That setting is yours to turn on in Meet.
4. **Online attendance counts.** A verified join (or an organiser's mark) counts as attendance, and certificates for
   online events go to people who attended enough sessions (organiser picks the number).

### Phase 2: roles

5. The event's creator becomes its organiser automatically.
6. An organiser gets the Console for their own events only: registrations, check-in, verified lists, certificates.
   No chapter-wide powers.
7. Only a lead or admin (or the event's lead organiser) can add or remove organisers; mentors can't review their own
   submissions.

### Phase 3: records

8. A person page in the Console: profile, roles, every registration, pass, attendance, submissions, points and
   certificates, across events.
9. Database fixes, each as a migration with a rollback note:
   - cancelling a registration hides that person's points and submissions for the event (or they move with the
     registration);
   - events and users are soft-deleted instead of hard-deleted, with consistent delete rules;
   - soft-deleted users can't sign in;
   - database-level checks that attendance, tasks and feedback stay within one event.

## Decisions (answered 26 Dec 2026)

1. **Visitors** see an overview and the schedule only: no seat counter (registration isn't capped) and no teams. The
   path is: event page → register → GDG Pass → Events in the dashboard → the event portal.
2. **One pass per event.** Each registration has its own random code; the QR encodes it.
3. **Meeting gate:** the verify screen plus the host's verified list, with Meet's "host must let people in" on.
4. **Certificates for online events:** every session attended and every scheduled task accepted. In-person events
   keep the door check-in rule.
5. **Registering is two steps** when an event has an interest form: step 1 is the organisers' form (it leads into the
   event's WhatsApp group; its answers stay in the form and are never stored here), step 2 is portal registration,
   which asks people to tick that they filled it (stored as `registrations.form_done_at`). The group link
   (`events.community_url`) shows only to confirmed pass holders. Sign-in is remembered for 30 days, renewed on use.

## Built so far (uncommitted)

- Phase 1 steps 1 to 4: teaser, no raw links, verify screen and verified list, online attendance and certificates.
- Board section 14: sticker badges from real records, the laptop lid on Home, peel-and-slap unlock, code confetti,
  the share card image (`/e/<slug>/card`) and the "Road to GSoC prep" starburst with its disclaimer.
- Two-step registration (migration 0011), Console fields for both links, the form column in the registrations list
  and CSV.
- Phase 2 and 3 are not started.
