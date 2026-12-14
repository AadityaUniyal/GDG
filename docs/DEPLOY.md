# Deploying

First set up on 2026-12-13. The site is live at **https://gdg-geu-portal.vercel.app**.

## What runs where

| Piece | Where | Notes |
|---|---|---|
| Site (`apps/web`) | Vercel project `gdg-geu-portal`, root `apps/web`, functions in `sin1` | Main app; owns `/api/*`, Byte, jobs, and forwards `/app` and `/admin` |
| GDG Pass (`apps/member`) | Vercel project `gdg-geu-member`, root `apps/member` | Served at `/app` through the portal's rewrites |
| Console (`apps/admin`) | Vercel project `gdg-geu-admin`, root `apps/admin` | Served at `/admin` through the portal's rewrites |
| Database | Neon project `gdg-geu` (`billowing-cloud-46253813`), Singapore, Postgres 17, database `gdg`, role `gdg_owner` | Free plan; scales to zero |
| AI (Byte) | Bedrock Nova Lite in `ap-south-1`, through the OIDC role `GdgGeuPortalVercelRole` | Only `gdg-geu-portal` (production and preview) can assume the role |

## Environment variables (names only)

All are set for **production** only. Values live in Vercel; never commit them.

- **All three projects:** `DATABASE_URL` (Neon *pooled* URL), `BETTER_AUTH_SECRET` (same value in all three), `BETTER_AUTH_URL`, `SITE_URL`, `DB_POOL_MAX=1`.
- **Portal only:** `JOBS_SECRET`, `MAIL_TRANSPORT`, `AWS_ROLE_ARN`, `BUDDY_AI=bedrock`, `BUDDY_AWS_REGION`.
  `JOBS_SECRET` must match the EventBridge connection that runs the outbox every 15 minutes; see `infra/aws/outbox-schedule/README.md`.
- **Admin:** `BUDDY_AI`, `BUDDY_AWS_REGION` and `AWS_ROLE_ARN`. These only feed the Byte control room's config panel.
- **Portal, Google sign-in:** `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them nobody can sign in, because email/password login only exists locally.
- **Optional, portal:** `MEMBER_APP_URL` and `ADMIN_APP_URL` override where `/app` and `/admin` are forwarded. On Vercel they default to `https://gdg-geu-member.vercel.app` and `https://gdg-geu-admin.vercel.app`.

Turborepo runs builds in strict env mode, so every variable a build reads must be listed under `tasks.build.env` in `turbo.json`. Otherwise the build can't see it.

## How `/app` and `/admin` reach the other two apps

The Hobby plan allows only 2 apps in a microfrontends group, and we have 3. So instead of a group, the portal joins them with plain Next.js rewrites (Next's "multi-zones" pattern). It costs nothing.

- `apps/web/next.config.ts` reads `microfrontends.json` and, on Vercel, forwards each child app's paths plus its asset folder to that app's own deployment:
  - `/app`, `/app/:path*` and `/vc-ap-944902/:path+` go to `gdg-geu-member.vercel.app`
  - `/admin`, `/admin/:path*` and `/vc-ap-dbb124/:path+` go to `gdg-geu-admin.vercel.app`

  The `vc-ap-…` names are the asset prefixes `@vercel/microfrontends` gives each child app, so they change if an app is renamed. Locally nothing changes: `npm run dev` still uses the microfrontends proxy on port 3000.
- The browser only ever sees `gdg-geu-portal.vercel.app`, so one sign-in cookie covers all three apps. `/brand/*` images and `/api/*` (sign-in, Byte) are served by the portal itself.
- Forms in GDG Pass and the Console use server actions, which reject a request whose `Origin` differs from the app's own host. Both apps therefore list the `SITE_URL` host in `experimental.serverActions.allowedOrigins`. Requests from any other origin are still rejected.
- Deploy order when a change touches routing: member and admin first, then the portal.
- Links between the apps must be plain `<a>` tags, not `<Link>`, because a soft navigation can't cross apps.
- Each forwarded request makes an extra hop from the portal to the child app. Moving to Vercel Pro with a real microfrontends group would route at the edge instead; the rewrites can then be deleted.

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

Project ids:
- portal: `prj_f0ia31eE82d7kQlVeMh4X4jq3FxP`
- member: `prj_Ol5yBmwvH8MfGDPxO15dL0nJDbBV`
- admin: `prj_FP1WEzWVP933rbFhf4eSU69V4LsH`

## Still to do

1. ~~One domain for all three apps~~ Done 2026-12-13 with free rewrites (see above). The microfrontends group was not possible on the Hobby plan (at most 2 apps per group).
2. ~~Google sign-in~~ Done 2026-12-13. Set up as follows, for reference:
   - Authorized redirect URI: `https://gdg-geu-portal.vercel.app/api/auth/callback/google`
   - Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on `gdg-geu-portal` only, then redeploy it. Sign-in runs in the site app (`/api/auth`); GDG Pass and the Console only read the shared session.
3. ~~First lead account~~ Done 2026-12-13: Google sign-in works, and the first account was granted `lead`, audited as `role.grant` via `cli`. Grant later leads in the Console (`/admin/team`), or with `npm run grant -- <email> lead` using the direct `DATABASE_URL`.
4. **Email.** SES sender verification, then `MAIL_TRANSPORT=ses`.
5. **Automatic deploys** (optional). Push the repo to GitHub (`AadityaUniyal/GDG`; the portal project is already linked to it).
