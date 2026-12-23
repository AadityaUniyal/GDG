# GDG on Campus Graphic Era University: Community Portal

The chapter's web portal: events with spike-safe registration and waitlists, member dashboards with tickets,
the core team, and (in later phases) check-in, certificates, projects and recruitment.

- **Design and architecture:** [docs/DESIGN.md](docs/DESIGN.md)
- **Set up and contribute:** [CONTRIBUTING.md](CONTRIBUTING.md) (about 15 minutes, no Docker needed)
- **Decisions:** [docs/adr/](docs/adr/)

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · PostgreSQL · Drizzle ORM ·
Better Auth (Google sign-in) · Vitest · GitHub Actions.

## Quick start

```bash
npm install
cp .env.example .env.local && cp .env.example .env   # then set BETTER_AUTH_SECRET
npm run db:start          # terminal 1: embedded Postgres on :5433 (keep it running)
npm run db:migrate && npm run db:seed   # terminal 2
npm run dev               # http://localhost:3100
```

## Status

Phase 0 (foundations), see [DESIGN.md §22](docs/DESIGN.md#22-roadmap). Working today: public pages, events,
event detail with live seat count, registration with waitlist and cancellation, member dashboard, team page,
design-system page, Google and local dev sign-in, CI.
