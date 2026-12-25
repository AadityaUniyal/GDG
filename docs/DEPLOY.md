# Deploying

First set up on 2026-12-13. The site is live at **https://gdg-geu.dev** (since 2026-12-25). `www.gdg-geu.dev` and the
old `gdg-geu-portal.vercel.app` both 308-redirect to it, keeping the path.

**Domain:** registered at Name.com, DNS there: `A @ 76.76.21.21` and `CNAME www 9d7b37c00b5f7d6c.vercel-dns-017.com`.
Production `SITE_URL` and `BETTER_AUTH_URL` are `https://gdg-geu.dev` (Vercel keeps them as type sensitive).

## What runs where

| Piece | Where | Notes |
|---|---|---|
| Site, GDG Pass (`/app`) and Console (`/admin`), all in `apps/web` | Vercel project `gdg-geu-portal`, root `apps/web`, functions in `sin1` | One app since 2026-12-23; also owns `/api/*`, Byte and jobs |
| Database | Neon project `gdg-geu` (`billowing-cloud-46253813`), Singapore, Postgres 17, database `gdg`, role `gdg_owner` | Free plan; scales to zero |
| AI (Byte) | Bedrock Nova Lite in `ap-south-1`, through the OIDC role `GdgGeuPortalVercelRole` | Only `gdg-geu-portal` (production and preview) can assume the role |

## Environment variables (names only)

All are set for **production** only. Values live in Vercel; never commit them.

- `DATABASE_URL` (Neon *pooled* URL), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `SITE_URL`, `DB_POOL_MAX=1`.
- `OWNER_EMAILS`: emails that always get admin on sign-in.
- `JOBS_SECRET`, `MAIL_TRANSPORT`, `AWS_ROLE_ARN`, `BUDDY_AI=bedrock`, `BUDDY_AWS_REGION`.
  `JOBS_SECRET` must match the EventBridge connection that runs the outbox every 15 minutes; see `infra/aws/outbox-schedule/README.md`.
- Google sign-in: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them nobody can sign in, because email/password login only exists locally.

Turborepo runs builds in strict env mode, so every variable a build reads must be listed under `tasks.build.env` in `turbo.json`. Otherwise the build can't see it.

## One app for the site, GDG Pass and the Console

Until 2026-12-23 these were three Vercel projects (`gdg-geu-portal`, `gdg-geu-member`, `gdg-geu-admin`) joined by
rewrites from the portal. They are now one Next.js app in `apps/web`, deployed as `gdg-geu-portal`:

- `app/(site)/…` is the public site, `app/app/…` is GDG Pass and `app/admin/…` is the Console. They share the root
  layout; each part keeps its own nested layout and its own stylesheet (`app/app/pass.css`, `app/admin/console.css`).
- Links between the three parts stay full-document `<a>` navigations (`AppLink`), so each part's CSS stays on its
  own pages and the cross-document launch transition still runs. ESLint enforces this for the Pass and Console files.
- `proxy.ts` sends signed-out visitors from `/app` to `/login?next=…`.
- The old `gdg-geu-member` and `gdg-geu-admin` projects are no longer used. Their last deployments were kept as a
  fallback for the switch-over.

## Database rules

- The app connects through Neon's **pooler**, which rejects startup parameters. `lib/db/client.ts` therefore skips the `statement_timeout` startup option for `-pooler` hosts, and the timeouts are set as role defaults instead:
  ```sql
  ALTER ROLE gdg_owner IN DATABASE gdg SET statement_timeout = '5s';
  ALTER ROLE gdg_owner IN DATABASE gdg SET idle_in_transaction_session_timeout = '10s';
  ```
- Run migrations over the **direct** (non-pooled) URL, from the Neon console, before deploying code that needs them:
  ```
  cd packages/core
  DATABASE_URL='<direct url>' npx tsx db/migrate.ts
  ```
- Never run `db:seed` or `db:demo` against production. They create fictional people. Real events are created in the Console.
- Local network quirk: some resolvers refuse `*.ap-southeast-1.aws.neon.tech`. If the migration fails with `ENOTFOUND`, switch DNS to 1.1.1.1 or run it from another network.

## Deploying from this machine

From the repo root. `.vercelignore` keeps `.env*`, `.data`, `.next` and `.turbo` out of the upload.

```
VERCEL_ORG_ID=team_nHBZ94CLHprNDBtnyo6msH2W VERCEL_PROJECT_ID=<project id> vercel deploy --prod --yes
```

Project id: `prj_f0ia31eE82d7kQlVeMh4X4jq3FxP` (`gdg-geu-portal`). A push to `main` also deploys it.

## Slow first loads (under investigation)

Measured 2026-12-23 on the live site: repeat loads of signed-in pages take 0.2-0.5 s, but about 1 in 20 first loads
stalls for 5-22 s before our code runs, on no particular page.

- `attachDatabasePool` (`packages/core/lib/db/client.ts`) closes idle database connections before Vercel pauses an
  instance, as Vercel documents for `pg`. It stopped no stalls on its own, but it prevents a separate dead-connection hang.
- Timing lines, on Vercel only, to find the cause. Search the logs for `[perf]`:
  - `[perf] boot` is a new server instance; `uptimeMs` is how long Node took to reach `register()`
    (`apps/web/instrumentation.ts`, `apps/web/lib/perf-boot.ts`).
  - `[perf] db-connect` / `db-close` are database connections opening (with `tookMs`) and closing.
- Remove both once the cause is known.

## Still to do

1. ~~One domain for all three apps~~ Done 2026-12-13 with rewrites, then replaced on 2026-12-23 by merging the three apps into one (see above).
2. ~~Google sign-in~~ Done 2026-12-13. Set up as follows, for reference:
   - Google Cloud project `quorum-506705`, OAuth client "Web client 1".
   - Authorized JavaScript origin: `https://gdg-geu.dev`; redirect URI: `https://gdg-geu.dev/api/auth/callback/google`
     (added 2026-12-25). The old `gdg-geu-portal.vercel.app` origin and callback are still listed, as a rollback.
   - Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on `gdg-geu-portal` only, then redeploy it. Sign-in runs at `/api/auth`.
3. ~~First lead account~~ Done 2026-12-13: Google sign-in works, and the first account was granted `lead`, audited as `role.grant` via `cli`. Grant later leads in the Console (`/admin/team`), or with `npm run grant -- <email> lead` using the direct `DATABASE_URL`.
4. **Email.** SES sender verification, then `MAIL_TRANSPORT=ses`.
5. **Automatic deploys** (optional). Push the repo to GitHub (`AadityaUniyal/GDG`; the portal project is already linked to it).
