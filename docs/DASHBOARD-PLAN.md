# Member and admin apps: as built

Status (2026-12-13): built and checked locally. Nothing is deployed yet.

Platform split (ADR-002):
- **Vercel** hosts the three Next.js apps.
- **Neon** holds the database.
- **AWS** runs the backend services: Bedrock Nova Lite for AI, SES for email, S3 for uploads, and EventBridge for jobs. Vercel reaches them through an OIDC IAM role.

## 1. Shape: one domain, three apps (Vercel Microfrontends)

> **Update 2026-12-23:** the three apps were merged into one Next.js app in `apps/web` (one Vercel project). The
> routes below are unchanged; GDG Pass now lives in `apps/web/app/app` and the Console in `apps/web/app/admin`.
> See `docs/DEPLOY.md`. The rest of this section describes the original setup.

| Path | App | Folder | Local port | Who |
|---|---|---|---|---|
| `/`, `/events`, `/team`, `/verify`, `/login`, `/api/*` | Site (default app) | `apps/web` | 3100 | Everyone |
| `/app/*` | **GDG Pass**, the member app | `apps/member` | 3101 | Any signed-in member |
| `/admin/*` | **Console**, the admin app | `apps/admin` | 3102 | Staff, filtered per permission |

In development, the microfrontends proxy runs on :3000 and routes to the apps (`npm run dev`).

Shared code lives in two packages:
- `packages/core`: Drizzle schema and migrations, Better Auth, RBAC, and the domain modules.
- `packages/ui`: brand CSS, Byte, and shared components.

Rules:
- Links between apps are plain `<a>` (`AppLink`) or `window.location.assign`, never `next/link`. The ESLint rule that flags this is turned off for `apps/member` and `apps/admin`, with a comment saying why.
- One origin means one sign-in cookie for all three apps.

**The launch moment.** All three apps opt into cross-document view transitions with `@view-transition { navigation: auto; }` in `brand.css`:
- The site's **Dashboard** button and GDG Pass's frame share the name `app-frame`, so the button grows into the app.
- GDG Pass's **Open Console** link and the Console surface share the name `console-frame`.
- Both transitions are confirmed to run (`pageswap` reports a view transition). Reduced motion turns them off.

## 2. GDG Pass (`/app`)

| Screen | What it does |
|---|---|
| Home | Pass card with greeting, level, XP bar and a countdown to the next ticket. Stats, announcements, a month-by-month streak strip, and badges you're close to. |
| Tickets | Upcoming ticket stubs with QR codes; past events. |
| Events | Upcoming events with your registration state. Registering happens on the site's event page. |
| Badges | Level ring, streak, and grids of earned and locked badges. There are 13 badges, worked out from check-ins and certificates only, with no points table (`modules/progress/rules.ts`). |
| Certificates | List of your certificates, plus a printable certificate with a QR code that links to `/verify/<code>`. |
| Profile | Handle, graduation year, bio, links (https only, host-checked), a public toggle and a live preview. |
| Byte | Prompt cards that open the chat. |

## 3. Console (`/admin`)

What each person sees depends on their permissions (`packages/core/lib/auth/permissions.ts`).

| Section | Screens | Permission |
|---|---|---|
| Pulse | Overview (KPIs, next events with fill bars, your tasks, an 8-week chart); Analytics (registrations by week, attendance funnel, check-ins by kind, member growth) | `admin:access`, `analytics:read` |
| Run events | Events, forms, registrations, CSV export, scanner; Certificates (issue to everyone checked in, set the kind, revoke); Tasks (kanban) | `events:manage`, `registrations:*`, `certificates:manage`, `tasks:manage` |
| Community | Announcements (composer with a GDG Pass preview, draft or publish, pin, audience, expiry); Byte control room (config, 14-day usage, a test console) | `announcements:manage`, `buddy:manage` |
| Governance | Roles, audit log | `roles:manage`, `audit:read` |

Every change goes through a server action that checks permission on the server and writes the audit log.

## 4. Data added

- Migration `0002_community`: an `announcements` table (tone, audience, pinned, publish and expiry) and a `tasks` table (status, priority, assignee, event, due date).
- Certificates use the existing table. Verify codes look like `GDG-GEU-XXXX-XXXX`, and the public page shows one of three results: valid, revoked or not found.

## 5. Local testing

```
npm run db:start                 # PGlite on :5433
npm run db:migrate
npm run db:seed
npm run db:demo -- <email>       # check-ins, certificates, a ticket, announcements, tasks
npm run grant -- <email> lead    # Console access
npm run dev                      # http://localhost:3000
```

The test account's email and password are in `.env.example` (`DEV_TEST_EMAIL`, `DEV_TEST_PASSWORD`).

## 6. Open items

- Create the Vercel projects `gdg-geu-member` and `gdg-geu-admin` and the microfrontends group. This needs approval.
- Neon terms must be accepted in the browser (Vercel team "Aaditya_Uniyal's projects").
- Byte character: the Figma sheet and Rive rig are specified in [BYTE-CHARACTER.md](BYTE-CHARACTER.md). The Figma connector needs authorising, and `@rive-app/react-canvas` needs installing.
- Sign-in in production needs Google OAuth credentials; email needs SES verification.
- Organizer photos need files and the organizers' consent.
- Integration tests (PGlite) for the certificate, task and announcement commands.
