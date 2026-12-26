# ZERO2PR event hub: plan

Status: proposal, 2026-12-24. Nothing below is built yet.
Event: ZERO2PR, online, 3–10 January 2027, sessions at 8 PM IST (6 sessions, 2 assignments, 1 showcase).
Sources: the event brief (ZERO2PR_Event_Description.pdf), the six Instagram posts, and the Instagram reel the owner linked
(only 6 of its 10 effects were visible without signing in: exploded view, before/after hero, liquid distortion, venom button,
spiral gallery, particle portrait).

This plan builds on [EVENT-PLATFORM-PLAN.md](EVENT-PLATFORM-PLAN.md). Its data model for challenges, submissions and the
points ledger is **already in production** (migration `0005_event_platform`), but no screens use it yet. ZERO2PR is the first
event to get a hub, so the generic hub gets built here, plus a ZERO2PR "skin" and four modules the generic plan didn't have:
the day banner, Meet sessions, GitHub projects and verified pull requests.

---

## 0. Decisions you need to make (my recommendation first)

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | What role does the open-source lead get? | An **event-scoped "organiser" role on ZERO2PR only**, not the global Console `admin`/`lead` role | Global admin can see every event's registrations, grant roles and read the audit log. The lead only needs this event. If their account is ever compromised, the damage stays inside one event. |
| D2 | Mascot name | **Decided 2026-12-25: renamed to "Forky"** (forking is the first step of a contribution). Earlier note: keep "Pixel" if you're comfortable, but be aware that **Pixel is a Google product brand** (the phones). Next to "Google Developer Groups", people may read it as an official Google character. The posts already carry "Not affiliated with Google or GSoC". | Your call; renaming after launch is harder than before. |
| D3 | Git-themed companion | Use git **motifs** (branch lines, commit dots, merge arrows, green tick, `+/-` diffs). **Don't use GitHub's Octocat or its logo as a mascot**: they are GitHub's trademarks. | Same reason as D2: avoid implying a partnership. |
| D4 | GitHub identity | **Participants link their GitHub account by signing in with GitHub once** (OAuth, no extra permissions). Typed usernames are only a fallback that an organiser approves by hand. | Without a verified link, anyone can paste someone else's pull request and claim the points. |
| D5 | Points for a merged PR | **A "Merged" badge, not points.** Points go for the attempt, its quality, and responding to review. | The brief is explicit: a merge is "not required and not guaranteed". Maintainers decide merges, so scoring them would be unfair. |
| D6 | Meet links | **v1: the organiser pastes each session's Meet link.** v2 (optional, after the event): a "Create Meet" button through the Google Calendar API. | v2 needs Google OAuth with a calendar permission, a consent-screen review and a stored token. That's too much risk 10 days before the event. |
| D7 | Expected participants | Tell me the registration target. The plan assumes up to 500 people at once, the platform's existing design target. | It sets the database size and load-test numbers. |

---

## 1. Time check (today is 24 Dec; the event starts 3 Jan)

That is **10 days**. The plan is ordered so each piece is live before the day it's first needed. Anything not needed on
day 1 ships during the event (§11).

| Needed by | What | First used |
|---|---|---|
| 2 Jan | Hub shell + ZERO2PR skin, organiser role, day banner, sessions with Meet links, announcements, Projects tab, online attendance, static Pixel | 3 Jan Discover |
| 4 Jan | GitHub account linking | 4 Jan Prepare (participants set up Git and GitHub) |
| 5 Jan | Tasks, submissions, review queue, points, live leaderboard | Assignment 1 follows the 5 Jan session |
| 7 Jan | Verified pull-request submissions | Assignment 2 follows the 7 Jan session |
| 9 Jan | Showcase gallery | 10 Jan Demonstrate |
| Rolling | Pixel's hand-drawn motions, added as the Figma frames arrive | Whole event |

---

## 2. What we're building, in one picture

```
 Public site  /events/zero2pr          (exists: event page + registration)
      │  register
      ▼
 ZERO2PR hub  /e/zero2pr               (new: its own layout, its own skin)
      ├─ Home         today's banner · live session + Join on Meet · your next task · your rank · announcements
      ├─ Journey      the six sessions as a commit graph · recordings · attendance
      ├─ Projects     GitHub repos the organiser added, with their own notes · good first issues
      ├─ Tasks        assignments + daily quests · submit · status · points
      ├─ Leaderboard  live · podium · your row
      └─ Showcase     (opens 9 Jan) everyone's work, then certificates

 Organisers see the same hub with an "Organiser mode" switch: a pencil on every block,
 plus Review and People tabs.  The Console (/admin) keeps working as it does today.
```

**Why a separate hub at `/e/[slug]`** (and not inside GDG Pass at `/app/...`):
- It gets its own layout. No GDG Pass rail, so it can look like ZERO2PR rather than GDG Pass with a green tint, and it loads
  less code.
- It stays in the same Next.js app, signs in with the same account and uses the same database. Nothing new to deploy or pay
  for.
- GDG Pass Home shows an "Open ZERO2PR" card while the event runs, so people can always find it.
- The route is generic: the next event can get a hub with the default GDG skin, or its own skin.

---

## 3. Look and feel: the ZERO2PR skin

### 3.1 From the posts
- **Ground:** pastel green `#ccf6c5`. **Accents:** green `#34a853` and bright green `#5cdb6d`. **Ink:** `#1e1e1e`. Pills in
  pastel blue, yellow and pink, as on the "6 Sessions / 2 Assignments / 1 Showcase" slide. Yellow `//` marks and sparkles.
- **Cards:** white **window cards** with a notched tab, a 2 px ink outline and three window dots (●●○) top-left, like the
  posts. They read as both a browser window and a terminal, which suits the theme.
- **Type:** Google Sans, heavy and tight, for titles ("ZERO 2 PR" with the green circled 2). Google Sans Code for labels,
  times and git microcopy.
- **The commit line:** every post ends with a line of commit dots (●—○—○—○). In the hub it becomes the **progress rail**:
  six dots for the six sessions, filled as days pass, with your attendance marked.
- **Starburst sticker:** "Road to GSoC 2027 prep" stays, always with the disclaimer.

### 3.2 Git language in the interface (light, never confusing)
- Section eyebrows read like commands: `$ git checkout day-3`, `~/zero2pr/projects`, `git log --journey`.
- Status chips borrow git words, with plain words next to them: **open**, **in review**, **changes requested**,
  **accepted ✓**, **merged** (badge).
- The Journey tab is drawn as a **commit graph**:
  - each session is a commit on `main`;
  - gap days (6 and 8 Jan) branch off as `assignment-1` and `assignment-2` and merge back;
  - 10 Jan is the merge commit "Demonstrate".
- Before/after (from the reel), done as a diff:
  - On Home, a `-` red "before" line shows your starting point ("0 PRs, 0 projects explored").
  - A `+` green "after" line fills in as you progress ("1 report, 1 PR opened").
  - A slider reveals one over the other.

### 3.3 How it plugs in (so other events don't pay for it)
- `events.theme` gains a `skin` key: `"gdg"` (default) or `"zero2pr"`.
- Each skin is a small folder (`apps/web/skins/zero2pr/`): CSS tokens, the mascot, page art and copy for empty states.
- The hub loads only the active skin's code (a dynamic import), so other events never download it.
- Organisers can still edit text, colour and banners. A skin only sets the character of the hub.

---

## 4. Pixel: hand-drawn in Figma, alive in the hub

### 4.1 Recommended pipeline (lightest that still feels hand-drawn)

**Tier A, "the rig" (default, about 10–15 KB):**
- Pixel is drawn in Figma as one SVG with **named layers**:
  `body, visor, eye-l, eye-r, pupil-l, pupil-r, mouth, blush-l, blush-r, antenna, antenna-ball, headphone-l, headphone-r,
  arm-l, arm-r, hand-l, hand-r, prop`.
- Each **mood is a Figma component variant** (`mood=happy`, `mood=stuck-on-git`, …) with **the same layers**, only drawn
  differently.
- A build script (SVGO keeps the layer ids) turns the export into one React component.
- Changing mood swaps the face, arm and prop shapes with a short CSS transition.
- Idle life is CSS on the layers: blink every 4–6 s, antenna bob, breathing, headphones pulse while a session is live.
- No animation library, and nothing runs off-screen or for people who ask for reduced motion.

**Tier B, "flipbook" (for 4–6 hero moments, loaded only when they play):**
- For moves you want **drawn frame by frame** (celebration jump, PR-opened dance, CI-failed facepalm, wave, the exploded-view
  intro):
  - the designer draws 8–14 frames per motion in Figma;
  - they're combined into one SVG sprite and stepped with CSS `steps()`.
- About 3–6 KB per frame before compression. Each motion downloads the first time it plays, never up front.

**Not recommended:**
- **Lottie and Rive** add a 100–250 KB player (Lottie needs After Effects or a plugin pipeline; Rive needs its own editor) for
  something the rig and flipbook already do. Worth revisiting only if you want complex state-machine animation later.
- **WebGL effects** from the reel (liquid distortion, particle portrait) are too heavy for phones.

**Figma hand-off:**
- Share the Figma file link. This workspace has a Figma connector, so I can pull frames and layers straight from the file
  instead of you exporting them by hand.
- Rules for the designer: one frame per mood, identical layer names in every variant, outlines converted to fills, no raster
  images, a 512×512 artboard.

**Until the drawings arrive,** Pixel ships as static poses traced from the post artwork. The moods swap without animation,
so nothing waits on the designer.

### 4.2 Moods: the four from the post, plus the ones the hub needs

| Mood | Where Pixel shows it |
|---|---|
| **happy / wave** | Hub home, first visit, onboarding |
| **stuck on git** (from the post) | Day 4 Prepare banner; a task where git setup failed |
| **reading code** (from the post) | Projects tab; Day 5 Investigate |
| **CI failed** (from the post) | A submission sent back with "changes requested". Pixel facepalms, then the next line encourages ("Happens to everyone. Read the note and push again.") |
| **PR opened!** (from the post) | A verified PR submission; Day 7 Build |
| **listening** (headphones on, bobbing) | A session is live; the Join button glows |
| **typing** (laptop with `//`, from slide 4) | Tasks tab; the submission form |
| **climbing** (on the Road-to-GSoC steps) | Leaderboard; moving up a rank |
| **sleepy** | Empty states; outside session hours ("Next session at 8 PM") |
| **celebrate** | Assignment accepted; Showcase day; certificate ready |

- **Click Pixel and it reacts:** it cycles through a short reaction and a tip for that page ("Tip: `git status` tells you
  where you are"). Tips are a small per-page list the organiser can edit, with no AI involved.
- **Day banner:** the organiser picks Pixel's mood for each day from a strip of mood thumbnails.
- **Exploded-view intro** (from the reel): the first time someone opens the hub in a session, Pixel's parts fly in and click
  together ("assembling your first PR…") in about 1 s. It replaces the GDG launch screen in this hub, can be skipped with a
  tap, and doesn't play for reduced-motion users.

---

## 5. Participant side

### 5.1 Getting in
1. They register on the public event page. This exists today, with the custom form, seats and waitlist.
2. The confirmation email and GDG Pass both show **"Open the ZERO2PR hub"**.
3. **Onboarding, about 3 steps on the first visit:**
   1. Pixel intro.
   2. "Link GitHub", one tap (D4). It can be skipped until Day 4, and the hub keeps a gentle reminder card until it's done.
   3. Choose how you appear on the leaderboard: name, or an anonymous handle.
4. Only confirmed registrants and event staff can open the hub. Everyone else gets the event page and a Register button.

### 5.2 Home ("today")
In order, top to bottom on phones:
1. **Today's banner** (§6.1): the stage title ("Day 3 · Investigate"), a one-line headline, Pixel in that day's mood, and one
   button (e.g. "Start Assignment 1").
2. **Live session card:**
   - Before: countdown, plus "Add to Google Calendar". The existing calendar file gets the Meet link added.
   - From 15 minutes before: **Join on Google Meet** (the "venom" goo button from the reel, the only place it's used).
   - While live: a red Live badge, Pixel listening, and **"I'm here"** to mark attendance (§6.3).
   - After: the recording link, once the organiser adds it.
3. **Your next task:** title, project, time left as a countdown that turns yellow under 24 h and red under 3 h, and its status.
4. **Your rank:** position, points and movement since yesterday, with a tap through to the leaderboard.
5. **Announcements:** pinned first, then newest, coloured by tone (info, reminder, urgent, celebrate).
6. **Zero → PR diff:** the before/after card from §3.2.

### 5.3 Journey
- The commit graph of the six sessions (§3.2). Tap a commit for:
  - the session description;
  - the Meet link (on the day) or recording (after);
  - resources (slides, docs). The resources module already exists.
- Your attendance is shown as filled or hollow dots.

### 5.4 Projects
- One card per repository the organiser added:
  - GitHub's own name, language, stars and last update;
  - **the organiser's description on top** ("Why this repo, what to look at, how to set it up");
  - tags and difficulty;
  - a "good first issues" count.
- Open a card to see:
  - its open **good first issues**, with links to GitHub;
  - the organiser's setup notes;
  - which tasks use this project.
- All GitHub data is fetched on the server and cached (§8.3). Opening a project never calls GitHub from the browser.

### 5.5 Tasks
- Grouped as **Open**, **Submitted / in review**, **Done**, and **Missed** (shown greyed out after the deadline).
- Each task shows: points, deadline countdown, linked project, what to hand in, and the status history ("in review →
  changes requested → accepted").
- Submission forms by task type:
  - **Report** (Assignment 1): a link (Google Doc, gist, Notion) or a PDF up to 2 MB, plus a short summary.
  - **Contribution** (Assignment 2): the **pull request link**. It is checked on the spot (§8.4), and the form shows what was
    found: repo ✓, your account ✓, opened during the event ✓. Plus a short "what I changed and why".
  - **Quest** (small daily tasks, optional): e.g. "Push your first commit to your practice repo". Most can be checked against
    GitHub automatically.
  - **Showcase:** the project or PR, a one-line pitch and an optional screenshot.
- After the deadline the form closes. The organiser can reopen a task for one person, and that is recorded.

### 5.6 Leaderboard
- Top 3 on a podium styled as the Road-to-GSoC steps, with Pixel climbing.
- Then the full list: your row pinned and highlighted, with movement arrows.
- Updates within about 20 seconds while the page is open (§8.2).
- Ties go to whoever reached the score first.
- The organiser can switch it to anonymous or hidden, and **freeze** it before the finale. People keep seeing the frozen board.

### 5.7 Showcase (opens 9 Jan)
- Everyone's showcase entries as a gallery.
- On laptops, the **spiral gallery** from the reel (CSS 3D, no WebGL). On phones and for reduced motion, a plain grid.
- During the 10 Jan session the organiser can put one entry "on stage" (a big card everyone sees).
- After the event, certificates are issued through the existing certificate system.

---

## 6. Organiser side ("their dashboard is the home page")

The organiser opens the same `/e/zero2pr`. An **Organiser mode** switch in the top bar turns on editing. Every block on the
page gets a pencil, and two tabs appear: **Review** and **People**. What they see is what participants see, so nothing gets
lost in translation.

### 6.1 Day banners
- The calendar is pre-filled from the brief:

  | Date | Stage |
  |---|---|
  | 3 Jan | Discover |
  | 4 Jan | Prepare |
  | 5 Jan | Investigate |
  | 6 Jan | Assignment day |
  | 7 Jan | Build |
  | 8 Jan | Assignment day |
  | 9 Jan | Technical Session |
  | 10 Jan | Demonstrate |

  There is also a "before the event" banner with a countdown, and an "after" banner with certificates and next steps.
- For each day the organiser edits:
  - the stage label and headline;
  - a short body (supports links);
  - Pixel's mood;
  - accent colour;
  - one button (label + link, or "go to task X" / "join session").
- There's a **live preview**, plus "preview as another day" so they can check the whole week in advance.
- The banner switches at **00:00 IST**. Times are stored in UTC and always shown in IST.

### 6.2 Sessions and Google Meet
- For each session: title, description, start and end time, **Meet link** (only `https://meet.google.com/…` links are
  accepted), recording link and resources.
- An "It's live" override, in case a session starts early or runs long.
- Changing a link updates Home, the calendar file and Journey straight away.

### 6.3 Attendance (online, no venue)
- **"I'm here"** appears on Home and Journey **only during the session**, from its start until 30 minutes after.
- One tap records attendance for that session, and is worth points (§7).
- The organiser sees counts per session and can fix individual records.
- This is online attendance, not the in-person check-in, which stays as it is.
- Honest limitation: someone could tap without staying. If that matters, the organiser can turn on a "code word" said in the
  session, typed to confirm. The Meet attendance API is not part of v1 (D6).

### 6.4 Projects
1. **Paste a GitHub URL.** The server reads the repo and fills in a preview card: name, description, language, stars, open
   issues.
2. The organiser adds **their own description and setup notes**, tags and difficulty, and the issue label to show (default
   "good first issue").
3. Drag to reorder, hide or archive.

### 6.5 Tasks (assignments)
- A short wizard:
  1. **Type:** report, contribution, quest or showcase.
  2. **Details:** title and instructions (Markdown), linked project (optional; "any repo" allowed).
  3. **Points:** points and grading — full points on accept, a custom amount up to the max, or auto-accept for quests.
  4. **Timing:** opens at and due at. They can be scheduled to unlock right after a session.
  5. **Hand-in:** what's accepted (link, text, file, PR) and attempts allowed.
- Duplicate a task; preview it as a participant.

### 6.6 Review queue (organisers and mentors)
- Filter by task and status. Each row shows the participant, the submission, and for PRs the verification result (author
  matches, repo matches, opened during the event, current state).
- Actions:
  - **Accept** (full or custom points);
  - **Request changes** with a note (Pixel shows "CI failed" to the participant);
  - **Reject** with a note;
  - **bulk-accept** auto-checked quests.
- Keyboard: J/K to move, A to accept, C to request changes.
- Target: every submission reviewed within 24 hours. The queue shows its oldest waiting item.

### 6.7 Points, leaderboard and people
- Manual points with a reason: "helped others in the Technical Session", "great showcase".
- Leaderboard visibility and freeze. CSV export.
- **People:** registrants, GitHub linked yes/no, sessions attended, tasks done, points. Filter for "no GitHub yet" or "missed
  Assignment 1", to nudge them in an announcement.
- **Announcements:** compose, pin, schedule, tone.

### 6.8 Roles inside the event (D1)

| Event role | Can do | Who |
|---|---|---|
| **organiser** | Everything in §6 for this event only | The open-source lead |
| **mentor** | Review queue, give manual points, see People | Session speakers and helpers you choose |
| (global lead/admin) | Everything, every event (unchanged) | You |

- Granted from the Console event page (People → Add organiser or mentor, by email of someone who has signed in).
- Every grant and every points change goes in the existing audit log.

---

## 7. Points: a fair, honest rubric (to agree with the lead)

**Principle:** reward **learning and careful contribution**, not PR volume or merges. Rewarding PR count teaches people to
spam real maintainers with low-effort PRs. That hurts the projects, has damaged open-source events before, and goes against
the brief.

| Activity | Points | How it's checked |
|---|---|---|
| Attend a live session ("I'm here") | 10 each (max 60) | Tap during the session window |
| Link GitHub | 10 | Automatic |
| Daily quest (e.g. first commit, fork + branch) | 10–20 each | Automatic GitHub check, or auto-accept |
| **Assignment 1: project investigation report** | up to 100 | Reviewed; graded against a short rubric shown to participants |
| **Assignment 2: first contribution attempt** (verified PR) | up to 150 | PR verified automatically; quality reviewed by a person |
| Responded to maintainer review on that PR | +30 | Reviewer confirms |
| Showcase presented on 10 Jan | 50 | Organiser marks it |
| Helping others (Technical Session, community) | up to 30 | Manual, with a reason |
| PR merged by maintainers | **badge, 0 points** (D5) | Automatic check of PR state |

Guards:
- One PR counts per contribution task.
- The PR must be opened **during the event**, by **your linked GitHub account**, to the task's repo (or any repo, if the task
  allows it).
- Tasks should tell people to comment on an issue and get a go-ahead from the maintainers before opening a PR.

---

## 8. Making it fast and cheap

### 8.1 Budget
- **Hub first load:** under about 120 KB of JavaScript (compressed). For reference, the public home page is about 190 KB
  after the last speed round.
- **Mascot rig:** about 15 KB, part of the page. Flipbook motions load when they play.
- **Not used:** no three.js, no Lottie or Rive player, no WebGL, no web fonts beyond the ones already loaded.
- **Static shell, streamed details:**
  - the layout, banner and session data come from the cache;
  - only personal parts (your tasks, rank, attendance) are fetched per person.
  This is the same pattern the site uses today.

### 8.2 Live leaderboard without servers held open
- The board is a small JSON file, `/api/e/zero2pr/board`, served from **Vercel's CDN cache** (refreshed at most every
  10 seconds, with stale copies allowed while refreshing).
- Your own row is highlighted in your browser from your user id. 500 people watching costs a handful of database queries a
  minute, not 25 a second.
- The page polls every 20 s **only while the tab is visible**. It stops when the phone locks or the tab is hidden.
- When the organiser scores something, the cache is refreshed straight away.
- If the board is anonymous or hidden, the server shapes the response; frozen boards are served as stored.
- No WebSockets or always-open connections, which serverless functions handle poorly and would bill for.

### 8.3 GitHub calls
- **Server-side only,** with a read-only GitHub token (`GITHUB_TOKEN`, added by you in Vercel). That allows about 5,000
  requests an hour, against 60 without a token.
- **Repo details:** cached for 1 hour.
- **Good first issues:** cached for 30 minutes. The search API has a tighter limit, about 30 a minute with a token.
- **PR checks:** once at submission, then refreshed by a small scheduled job at most every few hours, for the Merged badge.
- If GitHub is down or limited, the hub shows the last cached data and queues PR checks. The submission still saves.

### 8.4 Pull-request verification (Assignment 2)
1. Parse the link: `github.com/<owner>/<repo>/pull/<n>`. Anything else is rejected with a clear message.
2. Read the PR from GitHub and check:
   - **author = your linked account;**
   - **repo = the task's repo** (or allowed);
   - **created after the event started;**
   - not a draft (a draft is allowed but flagged).
3. Save the result with the submission: PR state, merged, author, checked at.
4. The reviewer sees the result; the participant sees it immediately.

### 8.5 Database (Neon)
- New tables are small, with indexes on `(event_id, …)`.
- Submissions and points are single inserts with unique keys, so retries never double-count. This is already the design of
  the existing tables.
- Before 3 Jan, **raise the compute range for the event week** (e.g. 0.25–2 CU), then lower it after. It's a production
  setting, so it waits for your approval.

---

## 9. Data changes

| Change | Detail |
|---|---|
| **New `event_staff`** | `event_id, user_id, role (organiser / mentor), granted_by`; unique per event + user |
| **New `event_days`** | `event_id, date (IST), stage, headline, body_md, mood, colour, cta_label, cta_target`; unique per event + date |
| **New `event_projects`** | `event_id, repo (owner/name), url, notes_md (organiser), tags, difficulty, issue_label, sort, hidden, github jsonb (cached details), fetched_at` |
| **New `session_attendance`** | `session_id, registration_id, marked_at, by (self / organiser)`; primary key on both ids |
| `event_sessions` + | `meet_url`, `recording_url`, `live_override` |
| `challenges` + | `kind` (report / contribution / quest / showcase), `project_id`, `verify` (none / github_pr / github_quest) |
| `submissions` + | `meta jsonb` (PR verification result), status gains `changes_requested` |
| `events.theme` + | `skin` (`gdg` / `zero2pr`) |
| GitHub link | Better Auth's existing `account` table (provider `github`); no new column. Needs a GitHub OAuth app (you create it; I never see the secret). |

- All changes add to what exists. Nothing is renamed or dropped (zero-regression rule).
- The migration is tested on a **Neon branch first**, and applied to production only with your go-ahead.
- `sessionProgress` (study-jam self-ticks) stays as it is; attendance is a separate table, so the two meanings never mix.

---

## 10. Security and privacy
- The organiser role only reaches one event; every write checks the event id against the person's event role.
- GitHub token and OAuth secret live only in Vercel settings. GitHub is the only outside service the server calls; links typed
  by people are never fetched by the server, only parsed.
- Leaderboard shows the chosen display name or anonymous handle, never emails. GitHub logins appear only to staff and on
  your own profile.
- Per-person rate limits on submissions and on the "I'm here" button.
- Files go in private storage with short-lived links (existing plan), and are capped at 2 MB.

---

## 11. Build order

Each step ends with lint, typecheck, tests, the full build and a browser check on phone and laptop. Each ships only after
your go-ahead.

| Step | Dates | Work |
|---|---|---|
| 1 | 24–26 Dec | Data changes on a Neon branch; event roles; skin system; hub layout and navigation (commit-line rail, bottom tabs on phones); static Pixel |
| 2 | 27–29 Dec | Home with day banners and their editor; sessions with Meet links, live states and attendance; announcements; Projects with GitHub details and good first issues |
| 3 | 29 Dec–1 Jan | Tasks, submissions (link, text, file), review queue, points ledger, live leaderboard (CDN JSON + polling); People tab |
| 4 | 1–2 Jan | GitHub linking and PR verification; Pixel moods wired to every page; exploded-view intro |
| 5 | 2 Jan | Load test on a Neon branch (500 simulated users); dry run with the lead and 5 test accounts; production migration and deploy; compute raised for the week (with your approval) |
| 6 | 3–9 Jan | Hand-drawn motions added as frames arrive; Showcase gallery by 9 Jan; fixes from live use |
| 7 | After 10 Jan | Certificates (existing); short retrospective with the numbers below; optional v2 Meet auto-create |

**Fallback if time runs short:**
- PR verification and the showcase gallery are the first to slip. Reviewers can check PRs by hand.
- Day banners, sessions with Meet, projects, tasks and the leaderboard are the core and don't slip.

---

## 12. How we'll know it worked

| Measure | Target (first run, so these become the baseline) |
|---|---|
| Registrants who open the hub | ≥ 80% |
| Live attendance per session | Tracked per day; watch the drop-off after day 1 |
| Assignment 1 submitted | ≥ 60% of active participants |
| Assignment 2: verified PR opened | ≥ 40% of active participants |
| Review turnaround | Every submission reviewed within 24 h |
| Speed | 95% of hub requests under 1 s; leaderboard updates within 20 s |
| Reliability | Zero lost or doubled submissions (checked against the points ledger) |
| Feedback | Post-event survey (existing feedback form) |

---

## 13. What could go wrong, and the answer

| Risk | Answer |
|---|---|
| Participants spam real projects with low-quality PRs | Points for quality, not count; one PR per task; claim the issue first; organiser reviews every PR |
| Someone claims another person's PR | GitHub link via sign-in, author check, opened-during-event check |
| GitHub rate limits or an outage | Token, caching, queued checks; submissions still save |
| Meet link changes at the last minute | One edit updates Home, Journey and the calendar file |
| Organiser account misused | Event-scoped role; audit log; you can remove the role instantly |
| Load spike at 8 PM | Cached shell, CDN leaderboard, raised compute, load test before the event |
| Mascot drawings late | Static Pixel ships first; motions are added without any other change |
| Day banner shows the wrong day | All dates in IST; "preview as another day" for the organiser |
