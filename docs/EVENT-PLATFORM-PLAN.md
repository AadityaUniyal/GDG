# Event platform plan: event hubs, challenges, points and leaderboard

Status: proposal, 2026-12-23. Nothing below is built yet.

Decided with the owner (2026-12-23):
- Only aaditya.uniyal22@gmail.com is admin by default. Students sign in with Google and land in GDG Pass.
- Not planned around one particular event: these are standard features the admin can switch on for any event.
- Everything is individual: each participant submits and earns points for themselves. There are no teams anywhere.
- Submissions can include a file upload as well as links and text.
- The visual template is the official **GDG On Campus Brand Guide** deck the owner shared (58 slides). §11 lists its rules
  for the portal.
- Design target: any event can have 200 to 500 participants using it at once.
- Most events are **online**. New work targets online events only: no new venue or in-person-only features. The existing
  check-in and certificates stay exactly as they are.

## 1. What we are building

One portal with two sides:

- **Console (admin side).** Only the owner's account gets in automatically, plus anyone the owner gives a role to.
  - Sign-in lands straight in the Console.
  - The owner manages roles, events, announcements, challenges, reviews and points.
- **GDG Pass (participant side).** Every participant signs in with Google.
  - It is an installable app on phones and laptops (a PWA, see §6).
  - Each event a participant joins opens its own **event hub**: a themed mini-portal for that event.

When an admin creates an event, they choose its look and which features its hub has. The hub exists as soon as the event is
published.

## 2. What exists today (built on, not rebuilt)

| Area | Today | Gap |
|---|---|---|
| Sign-in | Google sign-in; `/dashboard` sends staff to the Console and members to GDG Pass | The owner's email isn't guaranteed the admin role |
| Roles | Console → Roles: grant by email, only for people who have signed in | None |
| Events | Create, publish, register, waitlist, check-in, certificates, public page per event | No themes, no per-event features, no event hub |
| Announcements | Chapter-wide, audience "everyone" or "staff" | Can't be tied to one event, scheduled, or styled per event |
| Tasks | A **staff** kanban board (`modules/tasks`) | No participant tasks, submissions, points or leaderboard |
| XP and badges | Worked out from check-ins and certificates; no points table | Event points need their own ledger (§4) |
| App install | None | Web app manifest, icons, install button |
| Byte (AI) | Amazon Bedrock only; off in production (`BUDDY_AI=off`) | Groq → Gemini → Bedrock fallback chain |
| Database | Neon free plan, compute fixed at 0.25 CU, 1 GB storage | Needs headroom and caching for 500 users (§7) |

## 3. Admin side: what the Console gains

### 3.1 Owner account
- A new `OWNER_EMAILS` setting.
  - Any account signing in with a listed email is given the `admin` role on first sign-in; the grant is recorded in the audit log.
  - The owner can never be locked out, and no other email can make itself admin.
- Sign-in for the owner lands on the Console overview. This already works through `/dashboard` for anyone with a staff role.

### 3.2 Event builder (more options per event)
The current form becomes a step-by-step builder with a live preview.

1. **Basics:** title, kind, summary, description. Already there.
2. **Look:**
   - Banner template: a set of GDG-coloured patterns, e.g. confetti, grid, waves, blocks, dots, orbit, circuit, plain.
   - Card colour: blue, green, yellow or red.
   - Accent and emoji/icon.
   - An optional banner image link.
   - No image upload is needed, so no storage costs.
3. **When and where:** already there.
4. **Registration:**
   - Already there: seats, waitlist, open and close times, custom questions.
   - New: optional GEU-email-only registration.
5. **Hub features**, switched on per event:
   - Challenges and submissions
   - Points and leaderboard (individual), with public, anonymous or hidden visibility and a "freeze" switch for the final hour
   - Event announcements
   - Agenda and resources (these already exist under Extras)
   - Certificates (already there)
   - Check-in stays where it is today (Console → Check-in); the hub does not add anything new for in-person events.
6. **Review and publish.**

### 3.3 Challenges, reviews and points
- **Challenges:**
  - Title, description, points, open and due time.
  - Submission type: link, text, file, or a mix. Per challenge, the admin picks which file types are allowed (image or PDF).
  - Optional auto-accept, and attempts allowed.
  - They can be scheduled to unlock at a time.
- **Review queue:**
  - Filter by challenge or status.
  - Accept (full or custom points), reject with a note, bulk-accept.
  - Keyboard-friendly for fast reviewing.
- **Manual points:** bonus or penalty with a reason, e.g. for quiz winners or helping others.
- **Leaderboard view:** the same board participants see, plus a CSV export and a freeze switch.

### 3.4 Announcements
- Global or per event.
- Tone/colour: info, celebrate, urgent, reminder.
- Pin, schedule for later, and expire.
- Optional push to the installed app (later phase).

## 4. Data model (new tables, all in the existing Neon database)

| Table | Key columns | Notes |
|---|---|---|
| `events` (add columns) | `theme jsonb` (banner, colour, accent), `features jsonb` (which hub modules are on, leaderboard visibility, frozen) | No new table for settings |
| `challenges` | `event_id`, `title`, `body_md`, `points`, `opens_at`, `due_at`, `submission_type`, `auto_accept`, `sort_order` | Index on `(event_id, opens_at)` |
| `submissions` | `challenge_id`, `user_id`, `url`, `text`, `file_key`, `file_type`, `file_bytes`, `status` (pending/accepted/rejected), `awarded`, `reviewed_by`, `review_note` | Unique `(challenge_id, user_id)`, so there are no double submissions |
| `points_ledger` | `event_id`, `user_id`, `delta`, `reason`, `source` (submission/manual), `source_id`, `created_by` | Unique `(source, source_id)`, so a submission can't be scored twice |
| `announcements` (add columns) | `event_id` (nullable), `starts_at` | Existing table |

**The leaderboard is a sum over `points_ledger`:**
- It is calculated in one indexed query and cached for 15 seconds.
- Scoring an entry refreshes the cache straight away.
- 500 people watching it means a few database queries a minute, not 500.

**Every point change is a ledger row:** nothing is overwritten, everything can be audited, and points can be undone.

## 5. Participant side: GDG Pass and the event hub

- **Event hub** at `/app/e/<event>`:
  - The event's own banner and colours.
  - Tabs for each enabled feature: Home (countdown, pinned announcements, your rank), Challenges (open, submitted, accepted,
    with points), Leaderboard (live, your row highlighted, top 3 on a podium), Agenda, Resources.
- **No blank screens:**
  - Every page gets a coloured header band in its colour role (blue = learn, green = build, yellow = celebrate, red = live).
  - Every page gets a Byte empty state and skeleton loaders.
  - Celebrations (confetti, toast) when a submission is accepted or you climb the board.
- **Home:** your active event hubs pinned at the top while those events are running.

## 6. Installable app (the "download" option)

- GDG Pass becomes a **PWA** (Progressive Web App):
  - A web app manifest, app icons from the existing brand marks, and a standalone window with no browser bar.
  - An "Install app" button.
- On Android/Chrome/Edge it installs like an app. On iPhone it is "Add to Home Screen" (Apple has no install button for web
  apps; we show a short guide).
- No offline mode: events are online, so the app always loads live data.
- **Not planned:** Play Store or App Store apps. Store accounts, review and native builds are a big extra cost, and the PWA
  gives the same install-and-open experience.

## 7. Running well with 200 to 500 people

**Estimated load during a busy event:**
- 500 people, each with the leaderboard open and refreshing every 20 s, is about 25 requests a second.
- About 500 submissions within the last 10 minutes before a deadline.
- Admins reviewing at a few actions a second.

**How the design keeps that cheap:**
- **Cached reads:** leaderboard, challenge lists, announcements and event pages are cached for 5 to 15 s and refreshed by tag
  when an admin changes something. Most requests never reach the database.
- **Small, safe writes:**
  - Submissions are one insert with a unique key: no transactions held open, and retries are harmless.
  - Points are one ledger insert.
- **Connections:** keep Neon's pooled connection string and the small per-instance pool (`DB_POOL_MAX=5`). Neon's pooler
  handles thousands of client connections, so 500 users don't each need a database connection.
- **Database size:**
  - The current 0.25 CU compute (about a quarter of a CPU) is too small for a 500-person peak.
  - Proposed: before a big event, raise autoscaling to 0.25–2 CU, then lower it again. The free plan allows up to 2 CU.
  - Usage counts against the free monthly compute allowance; a full day at up to 2 CU is roughly 16 CU-hours.
  - This is a production setting change, so it always waits for your go-ahead.
- **Database storage:** files never go in the database, only a short key per file, so we stay far under Neon's 1 GB limit.
- **File uploads** (decided: included). Recommended home: **Supabase Storage**.
  - It is free, unused today, and keeps AWS credits untouched as asked.
  - The browser uploads straight to storage with a short-lived signed upload link, so 500 uploads don't pass through our
    servers or use database connections.
  - One file per submission. Images are shrunk in the browser before upload; PDFs are capped at 2 MB.
  - The storage bucket is private: only the submitter and admins can open a file, through short-lived links.
  - Budget: about 200 students × 5 challenges × under 1 MB is under 1 GB. Supabase's current free-tier limits must be
    checked before relying on it. If we get close, the admin can lower the size cap.
  - The Supabase database itself stays unused; only its file storage is used.
- **Rate limits:** per-user limits on submitting and on Byte, so one script can't flood the app.
- **Load test:** run once the features are built, against a **separate Neon test branch**, never production. Simulate 500 users
  browsing, submitting and watching the leaderboard. Pass mark: under 1 s for 95% of requests and no errors.
- **Supabase:** file storage only. A second database would split the data and double the connection limits to manage.

## 8. Byte AI: Groq → Gemini → AWS

- **Provider chain:**
  - Each provider sits behind one small interface.
  - On a rate-limit error (429), a server error or a timeout, Byte moves to the next provider and skips the failed one for
    a cool-down period.
  - The daily cap (`BUDDY_DAILY_CAP`) and the scripted replies stay as the final safety net.
- **Order:**
  1. Groq (fast, free tier)
  2. Gemini (free tier)
  3. Amazon Bedrock, **off until the app is complete** (`BUDDY_BEDROCK=off`), as asked, to save AWS credits
- **Keys:** `GROQ_API_KEY` and `GEMINI_API_KEY` are added by you in Vercel's settings. I never see or print them.
- **Privacy:** Byte only sends public event facts plus the user's question. No names, emails or tickets.
  - This matters because Gemini's free tier may use prompts to improve Google's products.

## 9. Build order

Each phase ends with tests, a full build and a browser check, then ships on its own after your go-ahead.

| Phase | Work | Done when |
|---|---|---|
| 1 | Owner admin bootstrap; data model and migration (checked on a Neon test branch first); event theme + features settings | Tests pass; migration checked on a branch |
| 2 | Challenges, submissions (links, text and file upload to Supabase Storage), review queue, points ledger, individual leaderboard (both sides) | A full loop works: create challenge → submit with a file → accept → leaderboard updates |
| 3 | Event hub for participants; event announcements | The hub shows only the features the admin switched on |
| 4 | Event builder "Look" step: banner templates, card colours, live preview (built from the brand guide's templates, §11) | Six or more banner templates, all within brand colours |
| 5 | Colour pass across every Console and GDG Pass page; empty states; celebrations | No plain-white screens left (checked page by page at phone and laptop size) |
| 6 | PWA: manifest, icons, install button | Installs on Android and desktop Chrome; iPhone guide shown |
| 7 | Byte provider chain; rate limits; caching review | Fallback proven by forcing each provider to fail |
| 8 | Load test on a Neon branch; fix what it finds | 500 simulated users pass the mark in §7 |

## 10. How we'll know it worked

- Every participant can sign in, join a hub and submit, with no lost or doubled submissions (checked against the ledger).
- The leaderboard updates within 15 s of an admin scoring, for both sides.
- Under the 500-user load test, 95% of requests finish in under 1 s, and the error rate stays under 0.5%.
- An admin can review a challenge's submissions quickly: filters, bulk accept, keyboard shortcuts.
- AWS spend stays at the Byte baseline (Bedrock off until the app is complete).

## 11. Visual rules from the GDG On Campus Brand Guide

The guide's colours (core, halftone, pastel, Off White, Black 02) and fonts (Google Sans, Google Sans Mono) already match
the portal's tokens. What the portal does not yet copy is how the guide **composes** a screen, which is why some pages read
as blank.

**How every guide template is built:**
1. **A full pastel background** in one colour: pastel blue, green, yellow or red. Never plain white.
2. **A white card with a folder-tab notch**, 2px Black 02 outline, large rounded corners. The tab carries a short label
   ("Event", "Upcoming", "Agenda").
3. **Line-art shapes in Black 02 ink:** globe, arrow, three-dots-and-arcs "people", scalloped arcs, `#`, `{ }`, sparkle `*`.
4. **Filled accent shapes** in the core or halftone colour of the same family: double slash `//`, three circles, pill chips
   for times and dates, the `#` and `{` blocks.
5. **One colour family per piece.** The logo's colour variant, accent text (names, university line) and shapes all follow
   the background colour.
6. **Photos sit in a notched frame** with the same outline and corner radius as the card.

**How the portal applies them:**
- **Page backgrounds:** every Console and GDG Pass page gets a pastel background from its colour role (blue = learn/events,
  green = build/projects/tasks, yellow = celebrate/badges/certificates/leaderboard, red = live/announcements/deadlines),
  with white notched cards on top. Home and Byte use Off White with mixed accents.
- **Event banners** (the builder's "Look" step): each template is a guide layout. The admin picks one, plus a colour family,
  and the event title, date pill and shapes are filled in. Planned templates:
  1. *Join us*: notched card + arrow + globe
  2. *Upcoming*: tab card + three circles + date pill
  3. *Agenda*: wide tab card + `{` and `#` blocks
  4. *Community*: people shape + globe + `//`
  5. *Photo*: notched photo frame + three dots (uses the optional banner image link)
  6. *Celebrate*: `//` + sparkle + scalloped arcs
- **New shapes to add to `packages/ui/ui/illustrations.tsx`:** arrow, people (three heads with arcs), scalloped arcs, hash
  block, curly-brace block, time pill, notched photo frame.
- **Certificates and announcements** follow the guide's certificate and announcement templates (pastel page, sticker
  shapes on the right).
- **Text on colour:** body text stays Black 02. Coloured text uses the darker "-text" tokens so it passes WCAG AA contrast.
  Colour is never the only signal; an icon or label always goes with it.

**Rules that stay fixed:**
- The logo is used as supplied, never redrawn or animated.
- Name the group "GDG on Campus Graphic Era University" (or "Google Developer Groups on Campus …"), never just "GDG".
  Use #GDGOnCampus on social links.
- Google Sans for text and Google Sans Mono for short labels and data.

