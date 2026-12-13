# GDG on Campus Graphic Era University: Community Portal

## System Design and Architecture Document

| | |
|---|---|
| **Status** | Draft v0.1, for core-team review |
| **Date** | 13 December 2026 |
| **Owner** | GDG on Campus GEU Lead |
| **Reviewers** | Tech lead, design lead, events lead, faculty advisor |
| **Reference** | awssbggeu.com (feature benchmark); GDG on Campus Brand Guide (visual system) |

> **How to read this.** Sections 1–4 cover *why* and *what*. Sections 5–15 cover *how* (architecture, data, flows, security,
> scale). Sections 16–18 are the design system and page specs. Sections 19–25 cover delivery: CI/CD, testing, cost,
> roadmap, team, risks and open questions. Every decision that matters has a short "why" and a "rejected alternative" so that
> next year's team can change it on purpose, not by accident.

---

## Table of contents

1. [Context and goals](#1-context-and-goals)
2. [Benchmark: what to learn from awssbggeu.com](#2-benchmark-what-to-learn-from-awssbggeucom)
3. [Requirements](#3-requirements)
4. [Capacity estimation](#4-capacity-estimation)
5. [Architecture overview](#5-architecture-overview)
6. [Technology stack and rationale](#6-technology-stack-and-rationale)
7. [Code organisation (modular monolith)](#7-code-organisation-modular-monolith)
8. [Data model](#8-data-model)
9. [Critical flows](#9-critical-flows)
10. [Rendering and caching strategy](#10-rendering-and-caching-strategy)
11. [Authentication and authorisation](#11-authentication-and-authorisation)
12. [Security and privacy](#12-security-and-privacy)
13. [Scalability and performance playbook](#13-scalability-and-performance-playbook)
14. [Reliability and failure modes](#14-reliability-and-failure-modes)
15. [Observability](#15-observability)
16. [Design system (from the brand guide)](#16-design-system-from-the-brand-guide)
17. [Information architecture and page specs](#17-information-architecture-and-page-specs)
18. [SEO and accessibility](#18-seo-and-accessibility)
19. [Environments, CI/CD and migrations](#19-environments-cicd-and-migrations)
20. [Testing strategy](#20-testing-strategy)
21. [Cost estimate](#21-cost-estimate)
22. [Roadmap](#22-roadmap)
23. [Team, ownership and sustainability](#23-team-ownership-and-sustainability)
24. [Risks](#24-risks)
25. [Open questions](#25-open-questions)
26. [Appendix: ADR index and glossary](#26-appendix-adr-index-and-glossary)

---

## 1. Context and goals

### 1.1 Problem

The chapter currently runs on Instagram (`@gdg.geu`), WhatsApp groups, Google Forms and spreadsheets. That creates
recurring pain:

- **Registrations are scattered.** Each event gets a new Google Form. No capacity limits, no waitlist, duplicate entries,
  manual de-duplication in Sheets.
- **Check-in is manual.** Paper lists or scrolling a sheet at the door means slow queues and unreliable attendance data.
- **Certificates are manual.** Someone mail-merges hundreds of PDFs, and nobody can check whether a certificate is real.
- **No institutional memory.** Past events, speakers, projects and team history live in someone's Drive and vanish when
  that core team graduates.
- **No single public face.** Sponsors, speakers, faculty and new students have nowhere authoritative to look.

### 1.2 Goals (in priority order)

1. **G1. One source of truth** for events, registrations, attendance, team and projects.
2. **G2. Registration that survives a spike.** A popular hackathon opening at 6 PM must not oversell seats, lose
   registrations or go down.
3. **G3. Member value.** Every member gets a profile, QR tickets, verifiable certificates and a record of what they did.
4. **G4. Core-team leverage.** Organising an event takes minutes, not an evening of Forms and Sheets.
5. **G5. Brand-correct and accessible.** Follows the GDG on Campus brand guide and meets WCAG 2.2 AA.
6. **G6. Survives graduation.** A new second-year contributor can run it locally in under 30 minutes and deploy safely
   on day one.

### 1.3 Non-goals (v1)

- Native mobile apps. A responsive, installable web app (PWA) covers the need.
- Chat or forums. Students already use WhatsApp and Discord. Don't compete with them.
- Payments and ticket sales. Add later only if the chapter really runs paid events. (If you do, keep it non-commercial
  and within university and GDG program rules.)
- Multi-chapter or multi-tenant SaaS. Design so it *could* be extracted later, but don't build tenancy now.
- Replacing the official GDG community platform (see [§25, Q1](#25-open-questions)).

### 1.4 Users and personas

| Persona | Who | Top jobs |
|---|---|---|
| **Visitor** | Prospective member, faculty, sponsor, speaker | Understand what the chapter does, see upcoming events, contact the team |
| **Member** | Registered student | Register for events, show a QR ticket, download certificates, showcase projects |
| **Volunteer** | Event-day helper | Scan tickets at the door, see the attendee count |
| **Core team** | Domain leads (tech, events, design, content, PR) | Create events, manage registrations, send updates, publish content, review recruits |
| **Lead / Admin** | Chapter lead, co-lead | Everything, plus role management, audit, data exports |
| **Faculty advisor** | University staff | Read-only dashboards and reports for approvals |

### 1.5 How success is measured

Agree on these targets *before* building, and review them after each semester.

| Metric | Target (end of semester 1) | How measured |
|---|---|---|
| Events run fully through the portal | ≥ 80% | Count of events with registrations in the DB |
| Registration success under peak | 0 oversold seats, < 0.5% 5xx | Load test + production logs |
| Door check-in time | < 5 s per attendee median | Timestamps between consecutive scans |
| Attendance data quality | Real attended / registered ratio known for 100% of events | `checked_in_at` coverage |
| Time to publish an event | < 10 min | Core-team survey + `created_at → published_at` |
| Lighthouse (mobile) on public pages | ≥ 90 Perf, 100 A11y, 100 SEO | CI Lighthouse run |
| Contributor onboarding | New dev runs it locally in < 30 min | Timed onboarding of each new member |

---

## 2. Benchmark: what to learn from awssbggeu.com

The AWS Student Builder Group site at GEU was reviewed on 13 Dec 2026 (pages: home, about, team, events, projects, gallery).
This review was done from fetched page text, so visual design, tech stack and performance were **not** checked. Run
Lighthouse on it yourself before quoting numbers.

**What it does well, worth matching:**

- Clear "at a glance" social proof (member counts, event turnout) on the home page.
- Named flagship programmes (community day, build challenges) that give the group a recognisable identity.
- A separate member portal for sign-up, distinct from the marketing site.
- Descriptive, SEO-friendly page titles. A simple 3-step "how to join".

**Gaps observed, where we can do better:**

| Observed gap | Our answer |
|---|---|
| Events page lists programmes without dates, status, capacity or a register button | Event pages with status, countdown, live seat count, one-click registration, add-to-calendar |
| Registration pushed out to third-party pages | Native registration with waitlist, custom questions and team sign-up |
| Team page is text-only (no photos or bios) | Team by tenure year with photos, roles, socials, plus an alumni archive |
| Projects have no detail pages or links | Project showcase with detail pages, repo/demo links, tags, member attribution |
| `/gallery` appeared to serve the home page content | Real albums per event, with lazy-loaded optimised images |
| Navigation differs between pages | One shared layout and nav config |
| Marketing site and portal are on separate hosts | One app, one login, one design system (public pages still static and fast) |
| No verifiable certificates seen | Public `/verify/<code>` page for every certificate |

> **Caution.** "Better than X" is not a goal by itself. Each of these features must earn its place against the success
> metrics in §1.5. If no one uses the gallery, don't build albums before check-in.

---

## 3. Requirements

### 3.1 Functional requirements by module

Priority: **P0** = MVP, **P1** = semester 1, **P2** = later.

**Public site**

| ID | Requirement | P |
|---|---|---|
| PUB-1 | Home: hero, upcoming events, stats, flagship programmes, partners, join CTA | P0 |
| PUB-2 | Events list: upcoming/past tabs; filter by type (workshop, talk, hackathon, study jam); search | P0 |
| PUB-3 | Event detail: description, agenda, speakers, venue/map or online link, seats left, register CTA, add-to-calendar (.ics, Google Calendar) | P0 |
| PUB-4 | Team: current core team by domain; past teams by year (alumni) | P0 |
| PUB-5 | About, Code of Conduct, Privacy, Terms, Contact | P0 |
| PUB-6 | Projects showcase with detail pages | P1 |
| PUB-7 | Blog / tech articles (MDX) | P1 |
| PUB-8 | Gallery: albums per event | P1 |
| PUB-9 | Resources: study-jam tracks, roadmaps, recordings | P2 |
| PUB-10 | Certificate verification `/verify/<code>` | P0 |

**Member area**

| ID | Requirement | P |
|---|---|---|
| MEM-1 | Sign in with Google; optional restriction or verification of `@geu.ac.in` addresses | P0 |
| MEM-2 | Profile: name, program, graduation year, socials, public/private toggle | P0 |
| MEM-3 | Register for an event with custom questions; get confirmation email + QR ticket | P0 |
| MEM-4 | Waitlist with automatic promotion and email when a seat frees up | P0 |
| MEM-5 | Cancel a registration (frees seat) | P0 |
| MEM-6 | Dashboard: my tickets, my past events, my certificates | P0 |
| MEM-7 | Hackathon team creation/join via invite code | P1 |
| MEM-8 | Submit a project to the showcase (moderated) | P1 |
| MEM-9 | Opt-in contribution points and badges | P2 |
| MEM-10 | Apply to recruitment drives | P1 |

**Admin / core team**

| ID | Requirement | P |
|---|---|---|
| ADM-1 | Event CRUD with draft → published → registration open/closed → completed lifecycle | P0 |
| ADM-2 | Registration form builder (text, choice, checkbox, URL; required flags) | P0 |
| ADM-3 | Registrations table: search, filter, status change, CSV export | P0 |
| ADM-4 | Check-in scanner (phone camera, works on flaky Wi-Fi) + manual search fallback | P0 |
| ADM-5 | Bulk email to registrants/attendees (templated, rate-limited, logged) | P1 |
| ADM-6 | Certificate generation for checked-in attendees from brand template | P0 |
| ADM-7 | Team/roles management | P0 |
| ADM-8 | Recruitment pipeline: cycles, roles, application form, stages, reviewer scores | P1 |
| ADM-9 | Content moderation (projects, profile reports) | P1 |
| ADM-10 | Event and chapter analytics (registrations vs attendance, funnel, repeat rate) | P1 |
| ADM-11 | Audit log of every admin action | P0 |

### 3.2 Non-functional requirements

| Area | Requirement |
|---|---|
| **Availability** | 99.5% monthly for public pages and registration (≈ 3.6 h/month budget). 99.9% during announced registration windows. |
| **Latency** | Public pages: TTFB < 200 ms from India via CDN. Registration POST: p95 < 500 ms at peak. |
| **Peak load** | See §4. Design target: 300 registration writes/s and 2,000 page req/s for 2 minutes without errors. |
| **Correctness** | Never oversell capacity. Never create two registrations for one user and event. No lost registrations after a 2xx. |
| **Core Web Vitals** | LCP < 2.5 s, INP < 200 ms, CLS < 0.1 at p75 on mid-range Android over 4G. |
| **Accessibility** | WCAG 2.2 AA. Keyboard-complete. Screen-reader tested on key flows. |
| **Security** | OWASP Top 10 controls (§12). Least-privilege roles. Every admin action audited. |
| **Privacy** | Collect the minimum. Comply with India's Digital Personal Data Protection Act, 2023 (§12.3). |
| **Recoverability** | RPO ≤ 24 h (≤ 5 min with point-in-time recovery if the DB plan offers it); RTO ≤ 4 h. |
| **Maintainability** | One repo, one language (TypeScript), typed end to end, CI green before merge, docs and ADRs kept current. |
| **Cost** | Fits free tiers or a small sponsor or credit budget (§21). |

---

## 4. Capacity estimation

Make assumptions explicit, then design with about 10× headroom. Replace these numbers with real data after the first
semester.

**Assumptions**

- Members after 2 years: ~5,000 accounts.
- Flagship event: 1,000 seats. Announced on Instagram and WhatsApp for a fixed opening time.
- 4,000 people try to register. 50% arrive in the first 60 seconds.

**Request math (flagship opening)**

| Quantity | Estimate |
|---|---|
| Registration attempts in first 60 s | 2,000 → **~33 writes/s** average, bursts maybe 3× → ~100/s |
| Page views around opening (≈5 per user: event page, login, form, confirmation, dashboard) | 2,000 × 5 / 60 ≈ **170 req/s** |
| Seat-count polls (every 10 s per open tab) | 4,000 / 10 ≈ **400 req/s**, served from a 5 s cache, so the DB sees ~0.2/s |
| **Design target (≈ 10× headroom)** | **300 writes/s**, **2,000 req/s** total for 2 minutes |

**Is that hard?** No, *if* the design is right. A modest managed Postgres runs thousands of short transactions per
second. Things that actually break student portals at this scale:

1. **Database connection exhaustion.** Serverless functions each open connections. → Use a connection pooler (§13.3).
2. **Uncached pages hitting the DB.** → Public pages are static/ISR at the CDN. Only the registration POST touches the
   DB (§10).
3. **Synchronous email in the request.** → A transactional outbox sends email asynchronously (§9.5).
4. **Race conditions on capacity.** → One atomic conditional `UPDATE` (§9.1), not "read count, then insert".
5. **Bots and refresh storms.** → Edge rate limiting + a CAPTCHA-style challenge on the registration POST (§12).

**Hot-row check.** Every confirmed registration increments one `events` row. If each transaction holds that row lock
for ~2 ms, one row allows ~500 increments/s, which is above our 300/s target but not by much. If a future event needs
more, switch to the *seat pool* pattern in §13.5. Don't build that pattern now.

**Storage growth** (tiny): ~5,000 users + ~30,000 registrations/year ≈ tens of MB in Postgres. Photos: ~2,000/year ×
~300 KB optimised ≈ 0.6 GB/year in object storage.

---

## 5. Architecture overview

### 5.1 The key decision: a modular monolith, not microservices

> **ADR-001: Build a single deployable Next.js application, internally split into domain modules with enforced
> boundaries, backed by one PostgreSQL database.**

**Why.** At this scale, the hard problems are correctness (capacity, idempotency), caching and *team turnover*, not
independent scaling of services. Microservices would add network failure modes, distributed transactions (the
registration flow needs one atomic transaction across events, registrations and the outbox), several deploy pipelines
and an ops burden that a rotating student team cannot carry. "Architecturally the best" means **the simplest design that
meets the NFRs and that next year's team can operate.**

**Rejected alternatives.**

| Option | Why not (now) |
|---|---|
| Microservices (events, auth, email services) | Distributed transactions, more infra, more cost, no real scaling need. Revisit only if a module needs a different runtime or very different scaling. |
| Static site + Google Forms | Fails G1–G4: no capacity, no waitlist, no check-in, no certificates, no data model. |
| Firebase (Firestore + Cloud Functions) | Viable and Google-aligned, but the data is relational (events ↔ registrations ↔ teams ↔ certificates). Capacity limits, reporting and exports are much easier with SQL constraints and joins. Documented as Alternative B in §6.3. |
| WordPress or other CMS | Good for content, poor for custom registration, check-in and RBAC flows. Plugin sprawl creates security debt. |

**Escape hatch.** Module boundaries (§7) and the outbox (§9.5) mean that, for example, the notification module can later
be pulled into a separate worker without rewriting callers.

### 5.2 System context

```mermaid
flowchart LR
  subgraph Users
    V[Visitor]
    M[Member]
    C[Core team / Volunteer]
  end

  subgraph Edge["Edge / CDN"]
    CDN[CDN + WAF + rate limits + bot challenge]
  end

  subgraph App["Portal (Next.js modular monolith)"]
    WEB[Public pages: SSG/ISR]
    MEMA[Member area: SSR + server actions]
    ADMA[Admin + Scanner PWA]
    API[Route handlers / server actions]
    JOBS[Job drain endpoint: outbox worker]
  end

  DB[(PostgreSQL + pooler)]
  OBJ[(Object storage: images, certificate PDFs)]
  KV[(Redis: rate limit counters, optional)]
  MAIL[Transactional email provider]
  GOOG[Google OAuth]
  CRON[Scheduler: every 1 min]
  OBS[Error tracking + logs + uptime]

  V --> CDN
  M --> CDN
  C --> CDN
  CDN --> WEB
  CDN --> MEMA
  CDN --> ADMA
  MEMA --> API
  ADMA --> API
  API --> DB
  API --> OBJ
  API --> KV
  API --> GOOG
  CRON --> JOBS
  JOBS --> DB
  JOBS --> MAIL
  JOBS --> OBJ
  App -.-> OBS
```

### 5.3 Request paths

| Path | Example | Served by | Touches DB? |
|---|---|---|---|
| **Static** | `/`, `/about`, `/events/devfest-26`, `/team` | CDN cache (ISR, revalidated on edit) | No (only at rebuild) |
| **Live fragment** | Seat count on an event page | Route handler with `Cache-Control: s-maxage=5` | ≤ 1 query per 5 s per region |
| **Personalised** | `/dashboard`, register button state | Server-rendered per request, session cookie | Yes (indexed point lookups) |
| **Write** | Register, cancel, check-in | Server action / route handler → one transaction | Yes |
| **Async** | Emails, certificate PDFs, image processing | Outbox → job drain | Yes |

---

## 6. Technology stack and rationale

### 6.1 Recommended stack (Alternative A)

| Layer | Choice | Why | Notes |
|---|---|---|---|
| Language | **TypeScript** (strict) everywhere | One language for UI, server and scripts. Types catch errors new contributors make. | `strict: true`, no `any` in domain code |
| Framework | **Next.js (App Router)** with React Server Components | SSG/ISR for public pages, SSR + server actions for the app, one deployable. The skill most students want to learn. | Pin the major version, upgrade on purpose |
| Styling | **Tailwind CSS** with brand tokens as CSS variables | Fast, consistent, tokens map directly to the brand guide | Tokens in §16.2 |
| UI primitives | **Radix UI** (headless) restyled to the brand | Accessible dialogs, menus, tabs without fighting a design language | Don't ship an off-the-shelf theme that looks generic |
| Database | **PostgreSQL 16+** (managed) | Transactions, constraints, JSONB for form answers, mature tooling | Same region as the app (§6.2) |
| ORM / migrations | **Drizzle ORM** + drizzle-kit | SQL-first, typed, light; migrations as reviewed SQL files | Raw SQL allowed for hot paths |
| Validation | **Zod** | One schema for forms, server actions and API input | Share schemas client ↔ server |
| Auth | **Better Auth** with Google OAuth, DB sessions | Google sign-in suits a GDG audience. DB sessions can be revoked. | Decided in Phase 0: [ADR-0004](adr/0004-auth-better-auth.md) |
| Background jobs | **Transactional outbox table + drain endpoint** run by a 1-min scheduler and right after a request (`after()`) | No extra queue service. Durable, because jobs commit in the same transaction as the data. | *Decided:* **Amazon EventBridge Scheduler** calls the drain endpoint every minute. Move to a managed queue only if volume demands it |
| Rate limiting | **Edge rules** (CDN/WAF) + **Upstash Redis** sliding window in app | Edge stops floods cheaply. App limits apply per user. | Redis optional at MVP |
| Bot protection | **Cloudflare Turnstile** or **reCAPTCHA** on registration and contact | Stops scripted mass registrations | Invisible or managed mode |
| Object storage | **Amazon S3** (*decided*), direct uploads via presigned URLs | Cheap. Uploads skip the app server. | Images served through an image optimiser/CDN |
| Email | **Amazon SES** (*decided*; transactional) | Deliverability, SPF/DKIM/DMARC, webhooks for bounces | Needs a verified domain and SES production access. Don't send bulk mail from a personal Gmail |
| AI | **Amazon Bedrock**, Amazon Nova Lite (*decided*) for the Byte buddy bot | Grounded in public chapter data only; streams answers; scripted fallback | Daily call cap in `bot_usage`, because the AWS kill switch doesn't stop Bedrock |
| AWS access | **Vercel OIDC → IAM role** | No long-lived AWS keys in Vercel; one least-privilege role (Bedrock, SES, S3) | Local dev uses the default AWS credential chain |
| PDF / images | **Satori / `@vercel/og`** for OG images, **`@react-pdf/renderer`** for certificates | Generated from React components with the brand fonts | Runs in the job worker |
| Hosting | **Vercel** (*decided*) for the Next.js apps, database on **Neon** Postgres, AI and backend services on **AWS** | Managed CDN + ISR + preview deploy per PR (great for student contributors), zero ops | Functions in Singapore/Mumbai near the DB. Check plan terms for a student org (§21) |
| DNS / edge | **Cloudflare** (DNS, WAF rules, Turnstile) | Free tier covers rate limiting rules and bot challenge | Or use the host's built-in firewall |
| Observability | **Sentry** (errors + performance), host logs, **UptimeRobot / Better Stack** (uptime) | Free tiers suffice. Alerts reach the on-call lead. | §15 |
| CI | **GitHub Actions** | Lint, typecheck, test, build, Lighthouse, migration check | §19 |

### 6.2 Region and latency

Put compute and the database **in the same region**, ideally Mumbai (`ap-south-1` / `bom1` / `asia-south1`, depending on
provider). One cross-region database round trip (e.g., Mumbai → Singapore ≈ 50–70 ms) multiplied by 5–10 queries per
request is the most common cause of a "slow but nothing is wrong" app. **Check that your chosen Postgres provider offers
a Mumbai region on the plan you can afford before you commit.**

### 6.3 Alternative B: Google Cloud-native

Use this if you get Google Cloud credits through the GDG program or want the team to build GCP skills:

- Next.js in a container on **Cloud Run** (`asia-south1`), min instances 0–1, max instances capped.
- **Cloud SQL for PostgreSQL** (no free tier, so budget for it) or an external Postgres.
- **Cloud Storage** + **Cloud CDN**, **Cloud Scheduler** → job drain endpoint, **Cloud Tasks** for retries.
- **Caveat:** self-hosted Next.js ISR caches pages *per instance*. With more than one instance you need a shared cache
  handler (e.g., Redis) or must rely on CDN caching with explicit purges. This is the main extra work compared to
  Alternative A.

The code stays portable either way: ship a `Dockerfile`, keep provider SDKs behind small adapter modules
(`lib/storage`, `lib/email`), and use no host-specific features in domain code.

---

## 7. Code organisation (modular monolith)

### 7.1 Repository layout

```
gdg-geu-portal/
├─ app/                          # Next.js routes only: thin, no business logic
│  ├─ (public)/                  # SSG/ISR marketing + content pages
│  │  ├─ page.tsx                # home
│  │  ├─ events/[slug]/page.tsx
│  │  ├─ team/, projects/, blog/, gallery/, verify/[code]/ ...
│  ├─ (member)/dashboard/...     # authenticated, SSR
│  ├─ (admin)/admin/...          # role-gated
│  ├─ api/                       # route handlers (webhooks, seat count, job drain, ics)
│  └─ layout.tsx
├─ modules/                      # ★ domain modules: the real application
│  ├─ events/       { queries.ts, commands.ts, policies.ts, cached.ts, actions.ts, index.ts }
│  ├─ registrations/
│  ├─ checkin/
│  ├─ certificates/
│  ├─ members/
│  ├─ teams/        # hackathon teams
│  ├─ projects/
│  ├─ recruitment/
│  ├─ content/      # blog (MDX), gallery
│  ├─ notifications/  # outbox consumers, email templates
│  └─ audit/
├─ lib/                          # cross-cutting infrastructure adapters
│  ├─ db/ (client, pooler config, tx helper)
│  ├─ auth/ (session, requireRole)
│  ├─ storage/, email/, ratelimit/, captcha/, logger/
├─ components/ui/                # design-system primitives (Button, NotchCard, Badge...)
├─ content/blog/*.mdx            # posts reviewed via pull requests
├─ db/schema/*.ts               # tables grouped by owning module (central so FKs can reference each other)
├─ db/migrations/*.sql
├─ tests/ (unit, integration, e2e, load/)
├─ docs/ (DESIGN.md, adr/, runbooks/, CONTRIBUTING.md)
└─ Dockerfile, .env.example, drizzle.config.ts
```

### 7.2 Module rules (enforced in CI with `eslint-plugin-boundaries` or `dependency-cruiser`)

1. `app/` may import a module's **public `index.ts` only**, never its internals.
2. Modules talk to each other through their public functions or **domain events via the outbox**, never by querying
   another module's tables directly. For example, `certificates` asks `registrations.listAttended(eventId)`; it doesn't
   `SELECT` from `registrations`.
3. Every command (write) does three things: checks a **policy** (`policies.ts`), validates input (Zod), and runs in a
   **transaction** that also writes the audit log and the outbox row.
4. No module imports from `app/`. No circular dependencies between modules.

These rules are what let a large student team work in parallel without stepping on each other, and they make later
extraction possible.

---

## 8. Data model

### 8.1 Entity relationship overview

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  USERS ||--o{ USER_ROLES : granted
  USERS ||--o{ REGISTRATIONS : makes
  EVENTS ||--o{ REGISTRATIONS : receives
  EVENTS ||--o{ SESSIONS : schedules
  SESSIONS }o--o{ SPEAKERS : features
  EVENTS ||--o{ HACK_TEAMS : hosts
  HACK_TEAMS ||--o{ REGISTRATIONS : groups
  REGISTRATIONS ||--o| CERTIFICATES : earns
  USERS ||--o{ PROJECT_MEMBERS : contributes
  PROJECTS ||--o{ PROJECT_MEMBERS : has
  EVENTS ||--o{ ALBUMS : documents
  ALBUMS ||--o{ MEDIA : contains
  RECRUITMENT_CYCLES ||--o{ RECRUITMENT_ROLES : opens
  RECRUITMENT_ROLES ||--o{ APPLICATIONS : receives
  APPLICATIONS ||--o{ APPLICATION_REVIEWS : scored_by
  TENURES }o--|| USERS : "core team history"
  OUTBOX }o--|| EVENTS : "async side effects"
  AUDIT_LOG }o--|| USERS : actor
```

### 8.2 Core tables (DDL)

Abridged to the parts that carry the design. Every table also gets `created_at` / `updated_at` columns.

```sql
create extension if not exists citext;
create extension if not exists pgcrypto;  -- gen_random_uuid()

-- ───────── Identity ─────────
create table users (
  id          uuid primary key default gen_random_uuid(),
  email       citext not null unique,
  name        text   not null,
  image_url   text,
  email_verified_at timestamptz,
  deleted_at  timestamptz,                       -- soft delete; PII scrubbed by a job (§12.3)
  created_at  timestamptz not null default now()
);

create table profiles (
  user_id     uuid primary key references users(id) on delete cascade,
  handle      citext unique,                     -- /u/<handle>
  program     text,                              -- e.g. B.Tech CSE
  grad_year   smallint check (grad_year between 2000 and 2100),
  university_id text,                            -- roll number: optional, PII, never public
  bio         text check (char_length(bio) <= 500),
  github_url  text, linkedin_url text, website_url text,
  is_public   boolean not null default false,
  updated_at  timestamptz not null default now()
);

create type role as enum ('member','volunteer','core','lead','faculty','admin');
create table user_roles (
  user_id    uuid not null references users(id) on delete cascade,
  role       role not null,
  granted_by uuid references users(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Core-team history: survives graduation, powers /team/2025, /team/2026
create table tenures (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references users(id),
  title     text not null,                       -- "Tech Lead", "Design Lead"
  domain    text not null,                       -- tech | events | design | content | pr | ops
  term      text not null,                       -- "2026-27"
  sort_order smallint not null default 0,
  unique (user_id, term, title)
);

-- ───────── Events ─────────
create type event_status as enum
  ('draft','published','registration_open','registration_closed','completed','cancelled');
create type event_kind as enum ('workshop','talk','hackathon','study_jam','meetup','social','devfest');

create table events (
  id            uuid primary key default gen_random_uuid(),
  slug          citext not null unique,
  title         text not null,
  summary       text not null check (char_length(summary) <= 280),
  body_md       text not null default '',
  kind          event_kind not null,
  status        event_status not null default 'draft',
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  timezone      text not null default 'Asia/Kolkata',
  venue         text,
  is_online     boolean not null default false,
  meeting_url   text,                            -- only shown to confirmed registrants
  cover_image_key text,
  capacity      integer check (capacity > 0),     -- null = unlimited
  confirmed_count integer not null default 0 check (confirmed_count >= 0),
  waitlist_enabled boolean not null default true,
  registration_opens_at  timestamptz,
  registration_closes_at timestamptz,
  registration_form jsonb not null default '[]',  -- question schema, validated with Zod
  team_min      smallint, team_max smallint,
  external_url  text,                             -- e.g. official GDG community event page
  published_at  timestamptz,
  created_by    uuid references users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at > starts_at),
  check (capacity is null or confirmed_count <= capacity),   -- last line of defence
  check (team_min is null or team_max is null or team_min <= team_max)
);
create index events_listing_idx on events (status, starts_at desc);

create table speakers (
  id uuid primary key default gen_random_uuid(),
  name text not null, title text, org text, bio text,
  photo_key text, links jsonb not null default '{}',
  user_id uuid references users(id)               -- if the speaker is also a member
);

create table sessions (                           -- agenda items
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  title text not null, starts_at timestamptz not null, ends_at timestamptz not null,
  room text, description text
);
create table session_speakers (
  session_id uuid references sessions(id) on delete cascade,
  speaker_id uuid references speakers(id) on delete cascade,
  primary key (session_id, speaker_id)
);

-- ───────── Registrations ─────────
create type registration_status as enum ('confirmed','waitlisted','cancelled');

create table hack_teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  invite_code text not null unique,               -- random, 8+ chars
  captain_id uuid not null references users(id),
  unique (event_id, name)
);

create table registrations (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references events(id),
  user_id       uuid not null references users(id),
  status        registration_status not null,
  answers       jsonb not null default '{}',
  team_id       uuid references hack_teams(id),
  ticket_code   text not null unique,             -- 128-bit random, base32; encoded in the QR
  checked_in_at timestamptz,
  checked_in_by uuid references users(id),
  source        text,                             -- utm/source for funnel analytics
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (event_id, user_id),                     -- ★ idempotency: one registration per user per event
  check (checked_in_at is null or status = 'confirmed')
);
create index registrations_event_status_idx on registrations (event_id, status, created_at);  -- waitlist order
create index registrations_user_idx on registrations (user_id, created_at desc);           -- dashboard

-- ───────── Certificates ─────────
create table certificates (
  id              uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references registrations(id),
  verify_code     text not null unique,           -- short, human-typeable, e.g. GDG-GEU-7K3M-Q9XA
  kind            text not null check (kind in ('participation','winner','speaker','volunteer','organizer')),
  pdf_key         text,                           -- null until the job renders it
  issued_at       timestamptz not null default now(),
  revoked_at      timestamptz,
  revoked_reason  text
);

-- ───────── Showcase & content ─────────
create type moderation_status as enum ('pending','approved','rejected');
create table projects (
  id uuid primary key default gen_random_uuid(),
  slug citext not null unique, title text not null, summary text not null,
  body_md text not null default '', repo_url text, demo_url text, cover_image_key text,
  tags text[] not null default '{}',
  event_id uuid references events(id),            -- built at a hackathon?
  status moderation_status not null default 'pending',
  created_by uuid not null references users(id)
);
create index projects_tags_idx on projects using gin (tags);
create table project_members (
  project_id uuid references projects(id) on delete cascade,
  user_id uuid references users(id),
  role text, primary key (project_id, user_id)
);

create table albums (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id), title text not null, slug citext unique not null
);
create table media (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references albums(id) on delete cascade,
  object_key text not null, width int, height int, blurhash text, alt text not null default '',
  sort_order int not null default 0
);

-- ───────── Recruitment ─────────
create table recruitment_cycles (
  id uuid primary key default gen_random_uuid(),
  term text not null unique, opens_at timestamptz not null, closes_at timestamptz not null
);
create table recruitment_roles (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references recruitment_cycles(id) on delete cascade,
  title text not null, domain text not null, description text, form jsonb not null default '[]'
);
create type application_stage as enum ('applied','screening','task','interview','offered','accepted','rejected','withdrawn');
create table applications (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references recruitment_roles(id),
  user_id uuid not null references users(id),
  answers jsonb not null, stage application_stage not null default 'applied',
  unique (role_id, user_id)
);
create table application_reviews (
  application_id uuid references applications(id) on delete cascade,
  reviewer_id uuid references users(id),
  rubric jsonb not null,                          -- {"technical":4,"communication":3,...}
  notes text, conflict_of_interest boolean not null default false,
  primary key (application_id, reviewer_id)
);

-- ───────── Platform ─────────
create table outbox (
  id          bigserial primary key,
  topic       text not null,                      -- 'registration.confirmed', 'certificate.requested'
  payload     jsonb not null,
  dedupe_key  text unique,                        -- protects against double-enqueue
  status      text not null default 'pending' check (status in ('pending','processing','done','dead')),
  attempts    int not null default 0,
  run_after   timestamptz not null default now(),
  locked_until timestamptz,
  last_error  text,
  created_at  timestamptz not null default now()
);
create index outbox_ready_idx on outbox (run_after) where status = 'pending';

create table audit_log (
  id         bigserial primary key,
  actor_id   uuid references users(id),
  action     text not null,                       -- 'event.publish', 'registration.status_change'
  entity     text not null, entity_id text not null,
  before     jsonb, after jsonb,
  ip         inet, user_agent text,
  at         timestamptz not null default now()
);
create index audit_entity_idx on audit_log (entity, entity_id, at desc);

create table points_ledger (                      -- P2, opt-in; append-only
  id bigserial primary key,
  user_id uuid not null references users(id),
  delta int not null, reason text not null, ref_type text, ref_id text,
  at timestamptz not null default now(),
  unique (user_id, reason, ref_type, ref_id)      -- no double-awarding
);
```

### 8.3 Modelling decisions worth knowing

- **`confirmed_count` is a denormalised counter** kept in the same transaction as the registration change. It makes the
  capacity check a single-row atomic update. A nightly job reconciles it against `count(*)` and alerts on drift.
- **Form answers are JSONB** against a versioned question schema stored on the event. Flexible per event, validated by
  Zod on write. Don't put anything you need to filter or join on into JSONB; promote it to a column.
- **`ticket_code` is random, not derived from the ID.** 128 bits of randomness makes guessing impossible without HMAC
  signing, and it can be rotated if a ticket leaks.
- **Re-registration after cancel**: the `unique(event_id, user_id)` constraint means a cancelled user re-registering
  *updates* their row back to `confirmed`/`waitlisted` (with a new `created_at` for fair waitlist order). They don't
  get a second row.
- **Soft-delete users** and scrub PII asynchronously, so historical attendance counts stay correct.

---

## 9. Critical flows

### 9.1 Event registration (spike-safe, no overselling, idempotent)

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant E as Edge (CDN/WAF)
  participant A as App (server action)
  participant D as Postgres
  participant W as Job drain
  participant M as Email provider

  B->>E: POST register (session cookie, captcha token, idempotency key)
  E->>E: IP rate limit, bot score
  E->>A: forward
  A->>A: auth session, Zod validate answers, verify captcha, per-user rate limit
  A->>D: BEGIN
  A->>D: INSERT registration (status=waitlisted) ON CONFLICT DO NOTHING
  alt row already existed
    A->>D: ROLLBACK
    A-->>B: 200 existing registration (idempotent)
  else new row
    A->>D: UPDATE events SET confirmed_count+1 WHERE count < capacity
    alt seat available
      A->>D: UPDATE registration SET status=confirmed
    else full
      Note over A,D: stays waitlisted (or rollback if no waitlist)
    end
    A->>D: INSERT outbox('registration.created') + audit
    A->>D: COMMIT
    A-->>B: 200 {status, ticket}
    A--)W: after(): trigger drain
    W->>D: claim outbox rows (SKIP LOCKED)
    W->>M: send confirmation + QR
  end
```

**Reference implementation of the transaction** (raw SQL via Drizzle's `sql` tag. This is a hot path, so be explicit):

```ts
// modules/registrations/commands.ts
export async function register(input: RegisterInput, actor: Session) {
  const ev = await events.getForRegistration(input.eventId);           // cached read, no lock
  assertCanRegister(ev, actor, new Date());                              // window, status, eligibility (policies.ts)
  const answers = buildAnswerSchema(ev.registrationForm).parse(input.answers);

  return db.transaction(async (tx) => {
    // 1) Claim the (event,user) slot. The unique constraint makes this idempotent.
    const inserted = await tx.execute(sql`
      insert into registrations (event_id, user_id, status, answers, ticket_code, source)
      values (${ev.id}, ${actor.userId}, 'waitlisted', ${answers}, ${newTicketCode()}, ${input.source})
      on conflict (event_id, user_id) do nothing
      returning id`);
    if (inserted.rows.length === 0) {
      return { outcome: 'already_registered', registration: await getMine(tx, ev.id, actor.userId) };
      // (the 'cancelled → re-register' case is handled in a separate branch, omitted here)
    }
    const regId = inserted.rows[0].id;

    // 2) Atomically take a seat. No read-then-write race: the WHERE clause is the check.
    const seat = await tx.execute(sql`
      update events set confirmed_count = confirmed_count + 1, updated_at = now()
      where id = ${ev.id} and (capacity is null or confirmed_count < capacity)
      returning confirmed_count`);

    let status: 'confirmed' | 'waitlisted' = 'waitlisted';
    if (seat.rows.length === 1) {
      status = 'confirmed';
      await tx.execute(sql`update registrations set status = 'confirmed' where id = ${regId}`);
    } else if (!ev.waitlistEnabled) {
      throw new EventFullError();                                       // rolls back the insert
    }

    // 3) Side effects are DATA in the same transaction: never lost, never sent for a rolled-back row.
    await outbox.enqueue(tx, `registration.${status}`, { regId }, `reg:${regId}:${status}`);
    await audit.log(tx, actor, 'registration.create', 'registration', regId, null, { status });
    return { outcome: status, registrationId: regId };
  });
}
```

**Why it's correct**

- **No overselling.** The capacity check and increment are one statement under a row lock. Two concurrent requests
  for the last seat serialise on the `events` row; the second sees `confirmed_count = capacity` and updates 0 rows. The
  `CHECK (confirmed_count <= capacity)` constraint is a backstop if a bug ever bypasses this path.
- **No duplicates.** `unique (event_id, user_id)`. Double-clicks, retries and two open tabs all collapse to one row.
- **No lost registrations.** The 2xx is returned only after `COMMIT`. Email is sent from the committed outbox row, so a
  crash between commit and email just delays the email.
- **Isolation level.** Default `READ COMMITTED` is enough here because the critical check lives inside a single
  `UPDATE ... WHERE`. Don't move it into application code.

**Client behaviour.** Disable the button on submit. Send an idempotency key. Show an optimistic "Reserving your
seat…" state. On network failure, retrying is safe.

### 9.2 Cancellation and waitlist promotion

```sql
-- inside one transaction
update registrations set status = 'cancelled', updated_at = now()
 where id = $reg and user_id = $user and status = 'confirmed'
returning event_id;                                  -- 0 rows → nothing to do

with next as (
  select id from registrations
   where event_id = $event and status = 'waitlisted'
   order by created_at
   for update skip locked                            -- safe under concurrent cancellations
   limit 1)
update registrations r set status = 'confirmed', updated_at = now()
  from next where r.id = next.id
returning r.id;                                      -- promoted → seat count unchanged

-- if nobody was promoted:
update events set confirmed_count = confirmed_count - 1 where id = $event;
-- + outbox('registration.promoted' | 'seat.freed') + audit
```

Cancelling a **waitlisted** registration is simpler: set it to `cancelled`. No counter change, no promotion.

**Policy choices** (record them in an ADR): auto-promote (simple, the default) vs. *offer with expiry*, where the
promoted person has e.g. 12 h to accept (fairer for in-person events, more moving parts). Close self-cancellation N hours
before the event so last-minute promotions don't go to people who can't make it.

### 9.3 Event-day check-in (fast, works on bad Wi-Fi)

- The **ticket QR** encodes `https://<domain>/t/<ticket_code>`. Scanned by a phone's normal camera, it opens the
  member's own ticket page. Scanned by the admin scanner, it checks the person in.
- The **scanner** is a PWA route (`/admin/checkin/<event>`) using the camera API (e.g., `BarcodeDetector` with a JS
  fallback library).

```sql
update registrations
   set checked_in_at = now(), checked_in_by = $volunteer
 where ticket_code = $code and event_id = $event
   and status = 'confirmed' and checked_in_at is null
returning id, user_id;
-- 0 rows → look up why: already checked in (show time + by whom) | waitlisted | cancelled | wrong event
```

- **Offline tolerance.** On opening the scanner, download the confirmed roster (ticket code → name, team) into
  IndexedDB. If the network drops, validate locally, mark green, and queue the check-in. Sync when back online. The
  `checked_in_at is null` guard makes the sync idempotent across multiple volunteer phones.
- **UX targets:** a full-screen green or red result with the attendee name, haptic and audio feedback, ready for the next
  scan in under 1 s. A manual name/email search fallback for people without phones.
- **Walk-ins:** volunteers can create an on-the-spot registration if capacity allows. This uses the same command as §9.1.

### 9.4 Certificates (generate, deliver, verify)

1. The admin clicks **Issue certificates** on a completed event → one `certificates` row per checked-in registration
   (plus winners/speakers/volunteers by kind), each with a unique `verify_code`, and an outbox row
   `certificate.render`.
2. The job renders a PDF from the brand certificate template (React → PDF, embedded fonts), uploads it to object storage,
   sets `pdf_key`, and emails a link.
3. **Public verification:** `/verify/GDG-GEU-7K3M-Q9XA` shows name, event, date, kind and *valid / revoked*. The QR on
   the PDF points to it. This makes certificates useful on LinkedIn and résumés, and it deters forgery.
4. **Revocation** sets `revoked_at` + reason (audited). The verify page reflects it immediately.
5. **Codes:** use a Crockford base32 alphabet (no 0/O/1/I confusion), with ≥ 40 bits of randomness per code.

### 9.5 Transactional outbox and job drain

- Writers insert into `outbox` **inside the business transaction**.
- `POST /api/jobs/drain` is protected by a shared secret header. It's called (a) by a scheduler every minute and
  (b) via `after()` right after a request that enqueued work.
- The drain claims a batch with
  `update outbox set status='processing', locked_until=now()+interval '2 min', attempts=attempts+1
   where id in (select id from outbox where status='pending' and run_after<=now() order by id for update skip locked limit 50)
   returning *`
  then dispatches each row to its handler.
- Success → `done`. Failure → `pending` with exponential backoff (`run_after = now() + 2^attempts min`). After 8
  attempts → `dead`, with an alert. Expired `locked_until` rows are reclaimed (crash recovery).
- **Handlers must be idempotent.** Use the provider's idempotency key, e.g. `reg:<id>:confirmed`, because delivery is
  at-least-once.
- Bulk email (ADM-5) fans out into per-recipient outbox rows. The drain respects the provider's rate limit.

### 9.6 Recruitment pipeline

Cycle → roles (each with its own form) → applications → stage transitions (audited) → reviews with a **rubric** and a
**conflict-of-interest** flag → offers. Two features worth having from day one:

- **Blind first-round review.** Reviewers see answers without name or photo, which reduces bias.
- **Reviewer calibration.** Show each reviewer's average score next to the panel average.

Applicants see only their own stage. Reviewer notes are never visible to applicants. Delete application data N months
after the cycle closes (§12.3).

---

## 10. Rendering and caching strategy

| Route | Strategy | Invalidation |
|---|---|---|
| `/`, `/about`, `/code-of-conduct` | Static (build time) | Deploy |
| `/events`, `/events/[slug]` | **ISR** with cache tags `events`, `event:<id>` | Admin edit → `revalidateTag('event:<id>')` |
| Seat count island on event page | Route handler, `Cache-Control: public, s-maxage=5, stale-while-revalidate=30` | Time-based (5 s) |
| Register button / "You're registered" | Client island → `GET /api/me/registration?event=` (private, no-store) | n/a |
| `/team`, `/projects`, `/gallery` | ISR, tag per collection | Admin edit |
| `/blog/[slug]` | Static from MDX | Merge to main → deploy |
| `/verify/[code]` | SSR + `s-maxage=60` | Revocation → `revalidatePath` |
| `/dashboard/**`, `/admin/**` | Dynamic SSR, `private, no-store` | n/a |
| Images | Image optimiser (AVIF/WebP, responsive `srcset`), long-lived immutable cache keyed by content hash | New key on change |

**Rule of thumb:** a public page must never need the database to render for an anonymous visitor at request time. Keep
personalisation in small client islands so the page shell stays cacheable. During a registration spike, 95%+ of traffic
is then served by the CDN.

---

## 11. Authentication and authorisation

### 11.1 Authentication

- **Google OAuth only** at launch: no passwords to store, reset or leak, and students already have Google accounts.
- **`@geu.ac.in` handling** (decision needed, §25 Q3): either (a) allow any Google account, mark `geu_verified` when the
  email domain matches, and let events restrict eligibility; or (b) only allow `@geu.ac.in`. Option (a) is recommended
  because external speakers, alumni and inter-college hackathon participants need accounts too.
- **Sessions** stored in the DB (revocable). Cookie: `HttpOnly; Secure; SameSite=Lax`. Rolling 30-day expiry. Admin
  sessions re-authenticate after 12 h.
- **Admin accounts** must have 2-step verification enabled on their Google account (policy + checklist).

### 11.2 Authorisation: RBAC + resource policies

Roles are *global capabilities*. Some actions also have a *resource* check (e.g., "is this my registration?").

| Capability | member | volunteer | core | lead/admin | faculty |
|---|:-:|:-:|:-:|:-:|:-:|
| Register / cancel own | ✓ | ✓ | ✓ | ✓ | ✓ |
| Check-in scanner (assigned events) | | ✓ | ✓ | ✓ | |
| Create/edit events, forms | | | ✓ | ✓ | |
| View registrant PII / export CSV | | | ✓ (own events) | ✓ | |
| Bulk email | | | ✓ (needs lead approval) | ✓ | |
| Issue/revoke certificates | | | ✓ | ✓ | |
| Moderate projects | | | ✓ | ✓ | |
| Manage roles | | | | ✓ | |
| View audit log, analytics | | | read own domain | ✓ | ✓ (read) |

Implemented as `policies.ts` per module (`canEditEvent(actor, event)`) and called by every command and every admin page
loader. **Never rely on hiding a button.** The server check is the control. Write tests that call each admin command as a
plain member and expect `403`.

**Least privilege in practice:** a volunteer role expires automatically after the event (`expires_at` on a per-event
staff assignment). CSV exports are audited and watermarked with the exporter's name.

---

## 12. Security and privacy

### 12.1 Threat model (abridged, STRIDE-style)

| Threat | Example | Control |
|---|---|---|
| Spoofing | Someone uses another student's ticket | Random 128-bit ticket codes; name shown on scanner; one check-in per ticket |
| Tampering | Member edits a request to confirm themselves past capacity | Server-side atomic capacity logic; no client-trusted status fields |
| Repudiation | "I didn't delete those registrations" | Append-only audit log with actor, IP and before/after |
| Information disclosure | Registrant phone numbers leaked via CSV or API | Field-level minimisation; exports role-gated and audited; no PII in URLs or logs |
| Denial of service | Bot floods registration at opening time | Edge rate limit, bot challenge, per-user limit, CDN-cached pages |
| Elevation of privilege | Member calls an admin server action directly | Policy check inside every command; automated 403 tests |
| Fake certificates | Forged PDF on a résumé | Public verify page + revocation |
| Mass registration / seat hoarding | Scripted accounts grab all seats | Captcha, account age/verification rules for flagship events, per-event caps |

### 12.2 OWASP Top 10 controls (checklist for PR review)

- **Injection:** parameterised queries only (Drizzle / `sql` tagged templates). Never string-concatenate SQL.
- **XSS:** React escapes by default. Markdown rendered through a sanitiser (allow-list). Strict **CSP** with nonces, and
  no `dangerouslySetInnerHTML` without sanitisation.
- **CSRF:** server actions have origin checks. Route handlers that mutate require same-origin + `SameSite` cookies.
- **SSRF / uploads:** uploads go straight to object storage via presigned URLs with content-type and size limits.
  Images are re-encoded server-side (strips EXIF, which also removes GPS location from photos).
- **Secrets:** host secret manager only. `.env.example` lists names, never values. Secret scanning in CI. Rotate on
  every core-team handover.
- **Dependencies:** Dependabot/Renovate, `npm audit` in CI, lockfile committed.
- **Headers:** HSTS, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
  (camera only on the scanner route).
- **Webhooks:** email-provider webhooks verified by signature.

### 12.3 Privacy and DPDP Act 2023

India's Digital Personal Data Protection Act, 2023 applies to personal data of students. This is not legal advice:
**confirm requirements with the university's IT or legal office.** The design follows these principles:

- **Purpose limitation and minimisation.** Collect phone or roll number only when an event really needs it (e.g., venue
  security lists), and only on that event's form, not on the profile by default.
- **Notice and consent.** A plain-language privacy notice; a consent checkbox at sign-up; separate opt-in for marketing
  emails and for a public profile.
- **Access, correction, erasure.** "Download my data" (JSON) and "Delete my account" in settings. Deletion soft-deletes,
  then a job scrubs PII within 30 days and keeps only anonymised attendance counts.
- **Retention.** Event form answers: deleted 12 months after the event. Recruitment applications: 6 months after the
  cycle. Audit logs: 2 years. Write these as scheduled jobs, not intentions.
- **Children.** If anyone under 18 can sign up (e.g., school outreach), DPDP has stricter consent rules. Default: users
  must confirm they are 18+, or that event is handled outside the portal.
- **Photos.** Gallery albums display a notice and a takedown request link. No face recognition, no tagging people by
  default.
- **Sharing with sponsors.** Never share registrant data with sponsors unless participants explicitly opt in on that
  event's form.

---

## 13. Scalability and performance playbook

### 13.1 Layers of defence for a spike, in order of effect

1. **CDN-cached pages** (§10). Most traffic never reaches the app.
2. **Edge rate limiting:** e.g., 20 req/10 s per IP on `POST /register`; 2,000 req/min per IP site-wide. Note that
   campus Wi-Fi puts many students behind a few NAT IPs, so **set per-IP limits generously** and rely on per-user limits
   in the app.
3. **Bot challenge** on registration submit.
4. **Pooled DB connections** (§13.3).
5. **Short transactions:** no external calls (email, storage, captcha verification) inside a DB transaction. Verify the
   captcha *before* `BEGIN`.
6. **Async side effects** through the outbox.
7. **Graceful degradation:** if the DB is saturated, return `503` with `Retry-After` and a friendly "high demand,
   retrying…" UI that backs off with jitter, instead of a timeout.

### 13.2 Database performance

- Index every foreign key used in a filter and every list query (indexes listed in §8.2). Check the query plan
  (`EXPLAIN (ANALYZE, BUFFERS)`) for every new list query in code review.
- Paginate with keyset pagination (`where (created_at, id) < ($1,$2) order by created_at desc, id desc limit 50`) on
  admin tables. Avoid `OFFSET` on large tables.
- Set `statement_timeout` (e.g., 5 s for web, 60 s for jobs) and `idle_in_transaction_session_timeout`.
- Analytics queries run on a read replica, or on materialised views refreshed by a job, never on the primary during an
  event.

### 13.3 Connections

Serverless functions scale out to many concurrent instances, and each can open connections. Use the provider's
**transaction-mode pooler** (PgBouncer or equivalent) for web traffic and a **direct connection** only for migrations.
Keep the app-side pool small (`max: 1–5` per instance). This is the most common way Postgres falls over at a student
event.

### 13.4 Frontend performance budget

| Asset | Budget (public pages, gzip) |
|---|---|
| JS on first load | ≤ 120 KB |
| LCP image | ≤ 150 KB AVIF/WebP, `priority` + preloaded, explicit width/height |
| Fonts | ≤ 2 families, subset (Latin), `font-display: swap`, self-hosted |
| Third-party scripts | None on public pages except privacy-friendly analytics (loaded after interaction/idle) |

Server Components by default. `"use client"` only for interactive islands (seat counter, register button, scanner,
form builder). Animations are CSS transforms/opacity only and respect `prefers-reduced-motion`.

### 13.5 If one event ever outgrows a single counter row (don't build this until needed)

- **Seat pool:** pre-insert N `seats` rows. Registration claims one with
  `update seats set reg_id=$1 where id = (select id from seats where reg_id is null limit 1 for update skip locked)`.
  This removes the single hot row.
- **Queue-based admission:** put requests in a queue, confirm asynchronously, and show "you're in line". This adds a
  managed queue and a polling UI.
- **Pre-registration + lottery** for extremely oversubscribed events. It's fairer than "fastest finger" and has no spike
  at all. **Worth considering as a product decision, not only a technical one.**

### 13.6 Load testing (required before every flagship event)

k6 script in `tests/load/registration.js`, run against a **staging copy** (never production) with seeded users:

```js
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  scenarios: {
    opening_spike: { executor: 'ramping-arrival-rate', startRate: 10, timeUnit: '1s',
      preAllocatedVUs: 500, stages: [{ target: 300, duration: '30s' }, { target: 300, duration: '90s' }] },
  },
  thresholds: { http_req_failed: ['rate<0.005'], http_req_duration: ['p(95)<500'] },
};
export default function () {
  const token = __ENV[`TOKEN_${__VU % 1000}`];          // pre-issued test sessions for seeded users
  const res = http.post(`${__ENV.BASE}/api/test/register`, JSON.stringify({ eventId: __ENV.EVENT }),
    { headers: { Cookie: `session=${token}`, 'Content-Type': 'application/json' } });
  check(res, { 'ok or full': (r) => [200, 409].includes(r.status) });
}
```

**Pass criteria:** thresholds met; afterwards `confirmed_count = capacity` exactly; `count(*) where status='confirmed'`
= `confirmed_count`; zero duplicate `(event_id,user_id)`; outbox drained within 5 minutes. The `/api/test/*` routes exist
only in staging builds and call the **same `register()` command** as production, skipping only the captcha (which can't be
solved by a load generator). Run a second, smaller scenario through the real page and server action to cover the rest.

---

## 14. Reliability and failure modes

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| DB unavailable | Writes fail; public pages still served from CDN | Health check, Sentry spike | Managed HA if affordable; `503 + Retry-After`; status banner |
| Email provider down | Confirmations delayed | Outbox `dead`/backlog alert | Retries with backoff; tickets also visible on dashboard |
| Bad deploy | Errors on key flows | Error-rate alert after deploy | Instant rollback to previous deployment; deploy freeze during registration windows |
| Bad migration | Data loss or lock | Migration CI check; lock timeout | Expand–contract migrations (§19.3); backup before risky changes; `lock_timeout` |
| Wi-Fi down at venue | Check-in stalls | Scanner offline indicator | Offline roster + sync (§9.3); printed fallback list for the door |
| Counter drift | Wrong seats-left number | Nightly reconciliation job | Reconcile + alert; DB `CHECK` prevents overselling anyway |
| Admin account compromised | Data exfiltration, defacement | Audit log anomalies | 2SV mandatory, short admin sessions, role review each term, revoke sessions |
| Key person graduates | Lost access to domain, DNS, cloud | n/a (it happens every year) | Accounts owned by a chapter Google Workspace/group account; documented in `docs/runbooks/handover.md` |

**Backups:** daily automated snapshots (provider), plus point-in-time recovery if the plan offers it, plus a weekly
logical dump (`pg_dump`) to separate storage. **Restore drill once per semester.** An untested backup is not a backup.

**Runbooks** (`docs/runbooks/`): registration day, rollback, DB restore, rotate secrets, handover, incident template.

---

## 15. Observability

- **Errors and traces:** Sentry on server and client, with releases tied to git SHA and source maps uploaded in CI.
  Scrub PII (emails, phones) in `beforeSend`.
- **Structured logs:** JSON with `request_id`, `user_id` (hashed), `route`, `duration_ms`, `outcome`. Never log tokens,
  answers or phone numbers.
- **Business metrics** (from the DB, shown on the admin dashboard): registrations/min, seats left, waitlist length,
  check-ins/min, outbox backlog, email bounces.
- **Uptime:** external checks on `/`, `/events`, and `/api/health` (which checks DB connectivity) every 1 min, with
  alerts to the lead and tech lead.
- **Alerts** (few and meaningful): 5xx rate > 2% for 5 min; p95 registration > 1 s; outbox backlog > 500 or any `dead`
  row; DB connections > 80%; certificate render failures.
- **Product analytics:** privacy-friendly and cookieless (e.g., Plausible or Umami, self-hosted or cloud) for page funnels.
  Avoid heavyweight trackers. They hurt performance and need consent banners.

---

## 16. Design system (from the brand guide)

### 16.1 Brand rules that affect the product

From the *GDG on Campus Brand Guide*:

- **Naming:** use "Google Developer Groups on Campus Graphic Era University" or "GDG on Campus Graphic Era University".
  Don't refer to the chapter as just "GDG" in body copy (the guide asks you to avoid the umbrella term to prevent
  confusion with city GDGs). Titles: "GDG on Campus Organizer". Hashtag: **#GDGOnCampus**.
- **Logo:** the horizontal lockup is preferred; the stacked lockup when space is tight. Use the official files from the
  guide's download links. Don't recreate, recolour or distort the logo.
  *Implemented:* `components/brand-lockup.tsx` uses the "GDG On Campus - Horizontal - Light" template. The official
  mark and wordmark PNG (`public/brand/gdg-mark-wordmark.png`) is unmodified. Only the template's editable line is
  set, to "Graphic Era University", at the template's position, size and colour. The favicon is the mark cropped
  without resampling (`app/icon.png`, `app/apple-icon.png`).
- **Visual language:** flat brand colours, **dark outlined line illustrations** (globe, people, slashes, sparkle), thick
  rounded-corner containers with a characteristic **"notched/tabbed" outline**, pastel backgrounds and real event
  photography inside rounded frames.
- **Website assets provided:** landing-page headers (2650×500, 1440×500, 640×500), banners, blog post images (1024×512),
  avatar and photo frames, speaker/agenda promos, certificate templates and developer profile badges (Speaker, Member,
  Organizer). Reuse these instead of inventing new ones.

> **Domain name caution:** check the GDG program's rules before registering a domain that contains "google" or "gdg".
> Trademark rules may apply. Ask your GDG program contact which domain pattern is allowed (§25 Q5).

### 16.2 Design tokens

```css
:root {
  /* Core (brand guide, RGB) */
  --blue-500:   #4285F4;  --green-500: #34A853;  --yellow-600: #F9AB00;  --red-500: #EA4335;
  /* Halftones */
  --blue-ht:    #57CAFF;  --green-ht:  #5CDB6D;  --yellow-ht:  #FFD427;  --red-ht:  #FF7DAF;
  /* Pastels (section backgrounds) */
  --blue-pastel:#C3ECF6;  --green-pastel:#CCF6C5; --yellow-pastel:#FFE7A5; --red-pastel:#F8D8D8;
  /* Greyscale */
  --off-white:  #F0F0F0;  --black-02:  #1E1E1E;   --white: #FFFFFF;

  /* Accessible text variants (NOT in the brand guide; added for WCAG AA, see 16.3) */
  --blue-text:  #1967D2;  --green-text:#188038;   --red-text:  #C5221F;  --yellow-text:#B06000;

  /* Semantic */
  --bg: var(--white);  --surface: var(--off-white);  --fg: var(--black-02);  --fg-muted: #5F5F5F;
  --outline: var(--black-02);  --outline-width: 2px;  --focus-ring: 3px solid var(--blue-text);
  --link: var(--blue-text);  --success: var(--green-text);  --danger: var(--red-text);

  /* Shape & space */
  --radius-sm: 12px;  --radius-md: 20px;  --radius-lg: 32px;   /* thick, friendly corners */
  --space: 4px;  /* 4-pt grid: 4, 8, 12, 16, 24, 32, 48, 64, 96 */

  /* Type */
  --font-sans: "Google Sans", "Google Sans Text", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: "Google Sans Code", "Google Sans Mono", ui-monospace, "SFMono-Regular", Menlo, monospace;
}
```

**Fonts.** The guide specifies **Google Sans** (primary; mix Regular and Bold for headings, Regular for body) and
**Google Sans Mono** (secondary; short "code-style" labels, names, metadata). *Update (Phase 0):* both **Google Sans** and
**Google Sans Code** are in the Google Fonts catalogue bundled with Next.js 16, so the app self-hosts them through
`next/font/google` (`app/layout.tsx`). Google Sans Code stands in for Google Sans Mono. The fallback stack keeps layout
stable while fonts load.

### 16.3 Contrast audit of brand colours (WCAG 2.2)

Ratios computed for this document using the WCAG relative-luminance formula:

| Colour | On white | On #1E1E1E | Use it for |
|---|---|---|---|
| Blue 500 `#4285F4` | 3.56 | 4.68 | Large text (≥ 24 px, or ≥ 18.66 px bold), icons, fills. **Not body text on white.** |
| Green 500 `#34A853` | 3.06 | 5.46 | Fills, illustrations, large text only |
| Yellow 600 `#F9AB00` | **1.93** | 8.62 | Fills with **dark** text on top. Never text on white. |
| Red 500 `#EA4335` | 3.92 | 4.25 | Fills, large text. Use `--red-text` for error messages. |
| Halftones (all) | 1.4–2.4 | 7–11.7 | Backgrounds/fills with dark text on top |
| Pastels | n/a | Black 02 text on pastels: **12.5–13.9** | Section backgrounds. Body text in Black 02. For muted text use `--fg-muted` `#5F5F5F` (4.81–6.39 on white, off-white and all pastels). Avoid the guide's `#666666` on pastel red (4.32, fails AA). |
| `--blue-text` `#1967D2` | 5.37 | n/a | Links and body-size brand text on white |

Rule: **brand colours carry fills and illustrations, Black 02 carries text.** That matches the guide's visual style and
passes AA.

### 16.4 Core components

| Component | Spec |
|---|---|
| **NotchCard** | The signature outlined container: 2px Black 02 stroke, `--radius-lg` corners, with an optional stepped notch (top-right or bottom-left). Build as an SVG path computed from the element size (ResizeObserver), falling back to a plain rounded rectangle on narrow screens. Content stays in normal DOM flow for accessibility. |
| **Button** | Primary: Black 02 fill + white text (16.7:1). Secondary: outlined. Brand-colour fills (blue/green) only with ≥ 18.66 px bold text, or use dark text. 44×44 px minimum target. Visible focus ring. |
| **Badge / Chip** | Event kind chips colour-coded (Workshop = blue pastel, Hackathon = red pastel, Study Jam = green pastel, Talk = yellow pastel) with Black 02 text **and** an icon, so meaning isn't carried by colour alone. |
| **Mono label** | `--font-mono`, 12–14 px, uppercase optional: dates, venue, "SEATS LEFT 42", speaker handles, as the guide intends for "code-style" metadata. |
| **EventCard** | Cover in a rounded photo frame, mono date/time line, title, kind chip, status pill (Open / Waitlist / Closed / Past), seats-left meter. |
| **Line illustrations** | Use the guide's globe, people, slashes and sparkle motifs as SVG components (`stroke: currentColor`, 2px), decorative with `aria-hidden="true"`. |
| **Photo frame** | Event photos inside rounded/notched frames, as in the guide's banners. |
| **Profile badges** | Member / Speaker / Organizer from the guide's developer profile badges, shown on profiles and certificates. |

### 16.5 Motion and dark mode

- **Motion:** subtle, purposeful. Card lift on hover (`translateY(-2px)`), dot motif "bounce" on the hero (once), the
  seat counter animates on change. All disabled under `prefers-reduced-motion: reduce`.
- **Dark mode (P2):** Black 02 background, off-white text, halftone colours for accents (they pass 7:1+ on Black 02),
  outlines in off-white. The brand guide is light-first, so launch light-only and add dark mode once tokens are stable.

---

## 17. Information architecture and page specs

### 17.1 Sitemap

```
/                         Home
/about                    Mission, what we do, faculty advisor, GDG program context
/events                   Upcoming | Past (filters: kind, month; search)
/events/[slug]            Detail · agenda · speakers · venue · register
/events/[slug]/register   Registration form (auth required)
/team                     Current core team by domain
/team/[term]              Past teams (2024-25, 2025-26 ...)
/projects  /projects/[slug]
/blog      /blog/[slug]
/gallery   /gallery/[album]
/resources                Study jams, roadmaps, recordings (P2)
/join                     How to join + recruitment (when a cycle is open)
/verify/[code]            Certificate verification
/u/[handle]               Public member profile (opt-in)
/contact  /code-of-conduct  /privacy  /terms
/login
/dashboard                My tickets · upcoming · history
/dashboard/tickets/[id]   QR ticket (installable, works offline)
/dashboard/certificates
/dashboard/settings       Profile, privacy, download/delete data
/admin                    Overview metrics
/admin/events  /admin/events/[id]  (details · form · registrations · comms · certificates)
/admin/checkin/[event]    Scanner PWA
/admin/team  /admin/projects  /admin/recruitment  /admin/audit
```

**Navigation (one config, used everywhere):** Events · Team · Projects · Blog · Gallery · About · **[Join]** button ·
avatar menu when signed in. Footer: Code of Conduct, Privacy, Terms, Contact, social links (Instagram, LinkedIn,
GitHub), "Part of Google Developer Groups" note.

### 17.2 Home page (wireframe)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [GDG on Campus logo · Graphic Era University]   Events Team Projects ... [Join] │
├──────────────────────────────────────────────────────────────────────────┤
│  (pastel blue bg, line globe + dots motif)                              │
│  ╭───────────────────────────────╮   ╭──────────────╮                   │
│  │ Build. Learn. Ship. Together. │   │  event photo │  ✳                │
│  │ Google Developer Groups on    │   │  (notched    │                   │
│  │ Campus · Graphic Era Univ.    │   ╰──────╮ frame)│                   │
│  │ [See upcoming events] [Join]  │          ╰───────╯                   │
│  ╰───────────────────────────────╯                                      │
├──────────────────────────────────────────────────────────────────────────┤
│ NEXT UP ▸ (mono) 18 JAN 2027 · 10:00 · CSIT BLOCK                         │
│ ╭ EventCard ╮ ╭ EventCard ╮ ╭ EventCard ╮      [All events →]             │
├──────────────────────────────────────────────────────────────────────────┤
│ AT A GLANCE   1,2xx members · 3x events · 2,xxx check-ins   (real DB numbers) │
├──────────────────────────────────────────────────────────────────────────┤
│ What we do: Workshops · Study Jams · Hackathons · DevFest  (pastel tiles)│
├──────────────────────────────────────────────────────────────────────────┤
│ Featured projects (3)        │ From the blog (3)                         │
├──────────────────────────────────────────────────────────────────────────┤
│ Partners / supporters logos   ·   "How to join" in 3 steps                │
├──────────────────────────────────────────────────────────────────────────┤
│ Footer                                                                    │
└──────────────────────────────────────────────────────────────────────────┘
```

Stats come from the database (counted, not typed by hand) and are cached daily. That way they stay honest and
current, unlike hard-coded marketing numbers.

### 17.3 Event detail page

```
Breadcrumb: Events › DevFest GEU 2027
╭──────────────────────────────── cover (rounded frame) ───────────────────────╮
[HACKATHON chip]  [● Registration open]                                         
DevFest GEU 2027                                                                
(mono) SAT 20 FEB 2027 · 09:00–18:00 IST · Main Auditorium   [Add to calendar ▾]
┌─────────────── main ───────────────┐  ┌──── sticky aside ────────────────┐
│ About this event (markdown)        │  │ SEATS LEFT  ▓▓▓▓▓▓░░  138 / 600   │
│ Agenda (sessions timeline)         │  │ [ Register ]  /  [ Join waitlist ]│
│ Speakers (cards)                   │  │ You're registered ✓ [View ticket] │
│ Venue (map link) / Online info     │  │ Closes in 2d 4h (countdown)       │
│ FAQ · Code of Conduct link         │  │ Share ▸ copy link / WhatsApp      │
└────────────────────────────────────┘  └───────────────────────────────────┘
```

The page shell is ISR-cached. The aside is a client island: the seat count is fetched from a 5 s CDN-cached endpoint,
and the button state comes from a private endpoint.

### 17.4 Member dashboard

Upcoming tickets first (big QR card, "Add to Google Wallet" can come later), then past events with certificate
download links, then profile completeness and quick links. Empty states explain what to do next ("No tickets yet:
browse upcoming events").

### 17.5 Admin event workspace

Tabs: **Details** · **Form** (drag-to-reorder questions, preview) · **Registrations** (table with filters, bulk status
change, export, search) · **Check-in** (live counter, open scanner, manual search) · **Comms** (templated emails,
send log) · **Certificates** (issue, preview, revoke) · **Settings** (capacity, waitlist, windows, eligibility).
A pre-publish checklist (cover image alt text, capacity set, form tested, opening time in IST confirmed) blocks
publishing until it's complete.

---

## 18. SEO and accessibility

**SEO**

- Unique `<title>` and meta description per page. Canonical URLs. `sitemap.xml` and `robots.txt` generated from the DB.
- **JSON-LD:** `Organization` on home; **`Event`** schema on every event page (name, startDate, endDate,
  eventAttendanceMode, eventStatus, location, organizer, offers with `price: 0`), which enables rich results in Google;
  `Article` on blog posts; `BreadcrumbList` on subpages.
- Open Graph and Twitter cards with **auto-generated brand OG images** per event and post (title + date on the brand
  background template).
- Human-readable slugs, and no content hidden behind client-only rendering on public pages.

**Accessibility (WCAG 2.2 AA)**

- Semantic landmarks, one `<h1>` per page, logical heading order, skip link.
- Every interactive element reachable and operable by keyboard. Visible focus (`--focus-ring`). Target size ≥ 24×24 px
  (AA), with 44×44 px as the house rule.
- Colour rules from §16.3. Status never shown by colour alone (icons + text).
- Forms: visible labels, inline errors linked with `aria-describedby`, error summary on submit, no time limits that
  can't be extended.
- The scanner announces results via an `aria-live` region and doesn't rely on audio alone.
- Images: meaningful `alt` text, required on upload for gallery and covers. Decorative illustrations `aria-hidden`.
- Testing: axe-core in CI (Playwright), manual NVDA (Windows) + TalkBack (Android) pass on register, ticket and
  check-in before each release.

---

## 19. Environments, CI/CD and migrations

### 19.1 Environments

| Env | Purpose | Data | Deploys |
|---|---|---|---|
| **Local** | Development | Embedded Postgres (PGlite, no Docker) or Docker Postgres, plus seed script (fictional users/events) | `npm run dev` |
| **Preview** | One per pull request | Ephemeral DB branch (if the provider supports branching) or shared staging DB | Automatic on PR |
| **Staging** | Load tests, pre-release QA, event rehearsals | Seeded + anonymised copy | On merge to `main` |
| **Production** | Real users | Real | Manual promote (or tag) from staging; **freeze during registration windows and event days** |

### 19.2 CI pipeline (GitHub Actions, on every PR)

1. Install with frozen lockfile → **lint** (ESLint + boundary rules) → **typecheck** (`tsc --noEmit`) → **format check**.
2. **Unit tests** (Vitest) → **integration tests** against a real Postgres service container.
3. **Migration check:** apply all migrations to an empty DB and to a snapshot of the previous schema; fail on destructive
   operations without an `-- allow-destructive` annotation.
4. **Build** → **E2E** (Playwright) on the critical journeys → **axe** accessibility checks → **Lighthouse CI** budgets.
5. **Security:** dependency audit, secret scanning, CodeQL (free for public repos).
6. Required: green CI + 1 review (2 for `modules/registrations`, `lib/auth` and `db/migrations`, enforced via
   `CODEOWNERS`).

### 19.3 Zero-downtime migrations (expand → migrate → contract)

1. **Expand:** add new nullable columns or tables. Deploy code that writes both old and new.
2. **Backfill** in batches (a job, not inside the migration).
3. **Switch reads** to the new shape.
4. **Contract:** drop old columns in a later release.

Set `lock_timeout = '3s'` in migrations. Never rename or drop a column in the same release that stops using it.

### 19.4 Repo hygiene

Conventional commits, a PR template (what/why/screenshots/test plan), `CONTRIBUTING.md` with a 30-minute local setup,
`good first issue` labels for new members, and branch protection on `main`.

---

## 20. Testing strategy

| Level | Tooling | What is covered | Target |
|---|---|---|---|
| Unit | Vitest | Policies, Zod schemas, form-schema builder, date/time-zone helpers, certificate code generator | Fast; ~70% of domain logic |
| Integration | Vitest + real Postgres (Testcontainers or CI service) | **Registration concurrency test** (fire 200 parallel registrations at a 50-seat event; assert exactly 50 confirmed, 150 waitlisted, no duplicates), cancellation + promotion, outbox retry/idempotency, RBAC 403s | All commands |
| E2E | Playwright | Sign-in (mocked OAuth in test), register → ticket → check-in → certificate → verify; admin creates and publishes an event | Critical journeys only |
| Accessibility | axe + manual screen reader | Key pages and flows | 0 serious/critical violations |
| Performance | Lighthouse CI; k6 (§13.6) | Budgets; spike scenario | Before each flagship event |
| Visual | Playwright screenshots (optional) | Design-system components | Catch accidental brand drift |

**The concurrency integration test is the most important test in the repo.** It proves G2 (spike-safe registration),
and it should never be skipped or deleted.

---

## 21. Cost estimate

Indicative only. **Free-tier limits and prices change, so verify on each provider's pricing page before deciding.**

| Item | Likely tier | Expected monthly cost |
|---|---|---|
| Web hosting (Vercel or Cloud Run) | Free/hobby tier, or credits | ₹0, unless you need team seats or the plan's terms exclude org use, then a paid plan |
| Postgres | Free tier of a managed provider (Mumbai region if available) | ₹0 to low thousands if you outgrow it |
| Object storage (R2/GCS) | < 10 GB | ₹0 to small |
| Email | Free tier (few thousand emails/month) | ₹0; bulk campaigns may need a paid tier |
| Cloudflare (DNS, WAF rules, Turnstile) | Free | ₹0 |
| Sentry, uptime monitor | Free dev tiers | ₹0 |
| Domain | `.in` / `.dev` / `.com` | ~₹800–1,500 per **year** |

**Plan-terms check:** some hobby/free hosting plans are restricted to personal, non-commercial use. A student chapter is
non-commercial, but sponsor logos and team accounts can change how a provider classifies you. Read the terms, and ask
your GDG program contact or the university whether Google Cloud credits are available for chapter infrastructure.

---

## 22. Roadmap

Each phase has **exit criteria**. Don't start the next phase until they're met.

| Phase | Weeks | Scope | Exit criteria |
|---|---|---|---|
| **0. Foundations** | 1–2 | Repo, CI, design tokens, NotchCard/Button/EventCard, DB schema v1, Google auth spike (ADR-004), seed data, deploy pipeline | New contributor runs locally in < 30 min; CI green; staging deployed |
| **1. MVP** (P0) | 3–6 | Public pages (home, events, event detail, team, about, legal), registration + waitlist + cancel, email via outbox, dashboard with QR ticket, admin event CRUD + form builder + registrations table + CSV, check-in scanner, audit log | Run **one real, small event** end to end (≤ 100 seats); concurrency test passes; Lighthouse ≥ 90/100/100 |
| **2. Event-ready** | 7–9 | Certificates + verify, bulk email, offline scanner, analytics dashboard, k6 load test, runbooks | Load test passes at design target; restore drill done; flagship event run on the portal |
| **3. Community** (P1) | 10–14 | Projects showcase, blog (MDX), gallery albums, hackathon teams, recruitment pipeline, team history pages | Next recruitment cycle run fully in the portal |
| **4. Growth** (P2) | later | Points and badges (opt-in), resources/study-jam tracks, dark mode, Google Wallet passes, public API for other campus clubs | Each feature justified by usage data from phases 1–3 |

**Status (13 Dec 2026):**
- Phase 0 is built, but not yet deployed.
- Phase 1 features are built and tested: admin event CRUD, the form builder, the registrations table with CSV
  export, roles, the audit log, QR tickets, the check-in scanner, emails via the outbox, and the sitemap.
- Phase 1 work still open:
  - captcha and a per-user rate limit on registration;
  - real content for the about/legal pages;
  - Lighthouse and axe checks in CI;
  - the exit criterion itself, which is running one real event.

**Evaluate and refine after every event:** compare registration vs attendance, door throughput, support questions
received and errors in Sentry. Turn findings into issues. That feedback loop matters more than any feature on this list.

---

## 23. Team, ownership and sustainability

The biggest long-term risk is **graduation**, not traffic.

- **Module owners:** each module in §7 has a named owner and a backup (`CODEOWNERS`). Owners rotate each term with an
  overlap month.
- **Chapter-owned accounts:** domain registrar, DNS, hosting, DB, email and Sentry belong to a chapter-controlled Google
  account or group with ≥ 2 admins (lead + faculty advisor). Never a personal account.
- **ADRs:** every significant decision gets a one-page ADR in `docs/adr/` (context, decision, alternatives,
  consequences). Future teams can then change decisions knowingly.
- **Handover checklist** (`docs/runbooks/handover.md`): rotate secrets, transfer ownerships, review roles, walk through
  runbooks, run a restore drill together.
- **Learning by design:** the codebase is a teaching asset. Run "contribute to the portal" study jams, label starter
  issues, and pair new contributors with module owners. This also fits GDG's mission.
- **Academic integrity:** if members use parts of this project for coursework or PBL, credit contributors properly and
  follow the university's rules on submitting shared work.

---

## 24. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Over-engineering delays launch past the next big event | Med | High | Phase exit criteria; MVP limited to P0; resist microservices/K8s |
| Duplicates the official GDG platform; split audience | Med | Med | Decide the relationship early (§25 Q1); link or sync instead of competing |
| Low adoption (students keep using Forms/WhatsApp) | Med | High | Make registration *faster* than a Google Form (one click when signed in); share deep links on Instagram/WhatsApp |
| Volunteer churn leaves the system unmaintained | High | High | §23 ownership, docs, boring tech, managed services |
| Privacy incident (exported CSV shared in a group chat) | Med | High | Minimise PII, audit + watermark exports, training for core team |
| Logo misuse | Low | Med | Use official logo files only; fonts come from Google Fonts (§16.2) |
| Free-tier limits hit during a spike | Low–Med | Med | Load test on staging; know upgrade path and cost in advance |
| Seat hoarding / no-shows | High | Med | Waitlist, cancellation reminders 24 h before, no-show tracking feeding eligibility for flagship events |

---

## 25. Open questions

These need decisions from the lead and core team before or during Phase 0:

1. **Relationship with the official GDG community platform.** GDG on Campus chapters usually list events on the official
   GDG community site. Does the program require RSVPs or attendance there for chapter reporting? Options: (a) portal is
   primary and you mirror events there with an `external_url`; (b) that platform handles RSVP and the portal handles
   content, check-in and certificates; (c) both, with manual reconciliation. **Ask your program contact. This changes the
   MVP scope.**
2. **Who maintains it after you?** Name the tech owner and a backup now.
3. **Account policy:** allow any Google account (recommended) or only `@geu.ac.in`?
4. **Budget and credits:** zero budget, sponsor-funded or Google Cloud credits? This decides Alternative A vs B (§6).
5. **Domain:** which domain pattern is allowed under GDG and Google brand rules, and who owns the registrar account?
6. **University requirements:** does GEU IT require hosting approval, a privacy review, or SSO with university
   credentials?
7. **Fairness policy for oversubscribed events:** first-come-first-served, or pre-registration + lottery (§13.5)?
8. **Content workflow:** are blog authors comfortable with MDX through pull requests, or do non-developers need a CMS?

---

## 26. Appendix: ADR index and glossary

### ADR index (to be written as separate files in `docs/adr/`)

| # | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith on Next.js + PostgreSQL (§5.1, [ADR-0001](adr/0001-modular-monolith.md)) | Accepted |
| ADR-002 | Hosting: Vercel (frontend) + Neon (Postgres) + AWS (Bedrock AI, SES, S3, EventBridge Scheduler) | Accepted 2026-12-13 |
| ADR-003 | Transactional outbox + scheduled drain instead of a message broker | Proposed |
| ADR-004 | Auth library: Better Auth ([ADR-0004](adr/0004-auth-better-auth.md)); account policy still open | Accepted |
| ADR-005 | Atomic counter for capacity; seat pool only if needed | Proposed |
| ADR-006 | Waitlist policy: auto-promote vs offer-with-expiry | Open |
| ADR-007 | Blog as MDX in repo (no CMS in v1) | Proposed |
| ADR-008 | Data retention periods (§12.3) | Proposed, needs university input |

### Glossary

- **ISR (Incremental Static Regeneration):** pages are pre-rendered and cached at the CDN, then re-generated when
  content changes. Fast like static, fresh like dynamic.
- **Server action:** a server-side function called directly from a React form; runs only on the server.
- **Transactional outbox:** writing "things to do later" (emails, PDFs) as rows in the same DB transaction as the data
  change, then processing them asynchronously. Guarantees no lost or phantom side effects.
- **`FOR UPDATE SKIP LOCKED`:** a Postgres row-locking mode that lets several workers claim different rows concurrently
  without blocking each other.
- **Idempotent:** doing it twice has the same effect as doing it once. Essential for retries.
- **RPO / RTO:** Recovery Point Objective (how much data you can lose) / Recovery Time Objective (how long you can be
  down).
- **Expand–contract migration:** changing a schema in backward-compatible steps so old and new code can run at the same
  time during a deploy.
