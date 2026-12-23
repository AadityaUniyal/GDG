# Contributing

Welcome! This guide gets you from zero to a running portal in about 15 minutes. If any step takes longer or
confuses you, that's a bug in this guide: open an issue.

## 1. Prerequisites

- **Node.js 22.12 or newer** (`node -v`). On Windows, use the official installer or `nvm-windows`.
- **Git.**
- Docker is **optional**. By default the database runs in-process (PGlite: real Postgres compiled to WebAssembly).

> **Windows + OneDrive:** don't keep the repo inside a OneDrive-synced folder (e.g. `Desktop` when Desktop
> backup is on). Syncing `node_modules` and `.next` makes installs and builds slow and can lock files.
> Use something like `C:\dev\gdg-geu-portal`.

## 2. Set up

```bash
git clone <repo-url> gdg-geu-portal && cd gdg-geu-portal
npm install
cp .env.example .env.local
cp .env.example .env
```

Generate a secret and paste it into **both** files as `BETTER_AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

(`.env.local` is read by Next.js, `.env` by the database scripts. Both are git-ignored.)

## 3. Database

**Option A, no Docker (default).** In a terminal you leave open:

```bash
npm run db:start
```

This serves an embedded Postgres on `localhost:5433` with data in `.data/pglite`. Keep `DB_POOL_MAX=1` with this
option: PGlite handles one connection at a time.

**Option B, Docker.** `docker compose up -d db`, then in both env files set
`DATABASE_URL=postgres://gdg:gdg@localhost:5432/gdg` and `DB_POOL_MAX=5`. Use this for load tests and to run the
concurrency tests against a real server.

Then, in another terminal:

```bash
npm run db:migrate
npm run db:seed      # fictional sample data; refuses to run against non-local hosts
npm run dev          # http://localhost:3100
```

## 4. Signing in locally

- **Without Google credentials:** `DEV_LOGIN=true` (the default in `.env.example`) shows a "Local development
  sign-in" form. Any email and an 8+ character password create an account on first use. It is disabled whenever
  `NODE_ENV=production`.
- **With Google:** create an OAuth client (Google Cloud Console → APIs & Services → Credentials → OAuth client
  ID → Web application), add `http://localhost:3100/api/auth/callback/google` as an authorised redirect URI, and
  set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env.local`. Never commit them.
- **Admin pages (`/admin`):** sign in once, then give yourself a role from the terminal:
  `npm run grant -- you@example.com admin`. After that, grant roles to others in **Admin → Roles** (audited).
  Roles: `volunteer` (door check-in), `core` (events), `lead` (plus exports, audit log and roles), `faculty`
  (read-only oversight), `admin`. Permissions live in `lib/auth/permissions.ts`.
- **Emails:** with `MAIL_TRANSPORT=console` (the default), emails print in the `npm run dev` terminal instead of
  being sent. They are queued in the `outbox` table and sent right after each request. `npm run jobs:outbox`
  runs the background worker that retries failures.

## 5. Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run check` | Lint + typecheck + tests: run before every push |
| `npm test` | Unit and integration tests (in-process PGlite by default) |
| `TEST_DATABASE_URL=… npm test` | Same tests against a real Postgres. **Drops the schema of that database.** |
| `npm run db:generate` | Create a migration after editing `db/schema/*` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm run build` | Production build (needs a migrated database: pages are prerendered from it) |
| `npm run grant -- <email> <role> [--revoke]` | Grant or revoke a role (bootstrap the first admin) |
| `npm run jobs:outbox` | Email outbox worker (polls every 15 s) |

## 6. How the code is organised

```
app/            routes only (thin): pages, layouts, route handlers
modules/<name>/ domain logic: queries, commands, policies, server actions; public API in index.ts
lib/            infrastructure: db client, auth, outbox, audit, codes
components/     design system (components/ui) and shared layout pieces
db/schema/      Drizzle tables, grouped by owning module
db/migrations/  generated SQL, reviewed like code
tests/          unit/ and integration/
docs/           DESIGN.md, ADRs
```

Rules (DESIGN.md §7.2), enforced by ESLint where possible:

1. Outside a module, import only `@/modules/<name>`, never `@/modules/<name>/<file>`.
2. A module only queries the tables it owns (see the header comment in each `db/schema/*.ts`).
3. Every write goes through a command that validates input (Zod), checks permissions, and runs in one
   transaction together with its audit and outbox rows.
4. `lib/`, `modules/` and `db/` never import from `app/`.

## 7. Next.js 16 notes

This project uses **Cache Components** (`cacheComponents: true`). It differs from older Next.js tutorials:

- Database reads on public pages go through `"use cache"` functions with `cacheLife` + `cacheTag`
  (see `modules/events/cached.ts`). After a change, call `revalidateTag(tag, "max")` or `updateTag(tag)`.
- Anything that reads cookies, headers or the current time must sit inside `<Suspense>`
  (see `app/(site)/events/[slug]/seat-panel.tsx`).
- Read the docs bundled with the installed version in `node_modules/next/dist/docs/` before relying on memory
  or blog posts.

## 8. Pull requests

- Branch from `main`: `feat/…`, `fix/…`, `docs/…`. Keep PRs small.
- Fill in the PR template. CI must be green, and one review is required.
- Schema changes need a migration and must be backward compatible (expand → migrate → contract, DESIGN.md §19.3).
- Never commit secrets, real student data or screenshots containing personal details.

## 9. Brand

Follow DESIGN.md §16 and the `/design` page. Brand colours are for fills and illustrations; text is Black 02
(`text-ink`). Use the official GDG on Campus logo files from the brand guide; don't redraw or recolour the logo.
