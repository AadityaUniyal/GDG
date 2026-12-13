# ADR-0004: Better Auth with Google sign-in

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-13

## Context

Members sign in with Google. Sessions must be revocable (admin accounts, lost devices). Contributors need to run
the app locally without OAuth credentials. DESIGN.md §6.1 left the library choice open (Better Auth vs Auth.js).

## Decision

Better Auth 1.7 with the Drizzle adapter, database-stored sessions, Google as the only production provider, and an
email+password provider enabled **only** when `DEV_LOGIN=true` and `NODE_ENV !== "production"`. Auth tables
(`users`, `auth_sessions`, `auth_accounts`, `auth_verifications`) live in our own schema and migrations. New users
get the `member` role through a database hook.

## Alternatives considered

- **Auth.js (NextAuth):** widely used, but its v5 line stayed in beta for a long time; DB-session setup with
  Drizzle needed more glue.
- **Firebase Auth:** adds a second user store to keep in sync with Postgres.

## Consequences

- Users have text IDs (Better Auth generates them); other tables use UUIDs.
- The email domain policy (`@geu.ac.in` or any Google account, DESIGN.md §25 Q3) is still open; implement it in
  the `user.create.before` hook once decided.
- Revisit if the university requires SSO with university credentials.
