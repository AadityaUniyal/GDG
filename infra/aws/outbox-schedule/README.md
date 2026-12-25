# Outbox schedule (EventBridge → portal)

Every 15 minutes, EventBridge calls `POST https://gdg-geu.dev/api/jobs/outbox` (was `gdg-geu-portal.vercel.app`
until 2026-12-25; that host now redirects). Each run:

- queues day-before reminder emails (events starting in 20–26 hours; one per registration, deduplicated), and
- sends anything left in the email outbox (most emails already go out right after the action that queued them).

Set up 2026-12-14 in account 145023097151, region **ap-southeast-1** (same as the Vercel functions, sin1).

| Resource | Name |
|---|---|
| EventBridge connection (API key auth) | `gdg-geu-jobs` sends `Authorization: Bearer <JOBS_SECRET>` |
| API destination | `gdg-geu-outbox` (POST, max 1 call/second) |
| Rule | `gdg-geu-outbox-every-15m`, `rate(15 minutes)`, 2 retries, events older than 10 min dropped |
| IAM role | `GdgGeuJobsEventBridgeRole`: trusted by events.amazonaws.com (this account only), may only `events:InvokeApiDestination` on `gdg-geu-outbox` |

**Cost:** scheduled rules are free; API destinations are $0.20 per million calls (about 2,900 calls a month), and the
connection's Secrets Manager secret is included in that price. Paid from credits.

**Secret:** `JOBS_SECRET` lives in two places only: the portal's Vercel production env (marked sensitive) and the
EventBridge connection. It is not in the repo. To rotate it, update the connection (`events:UpdateConnection`,
`ApiKeyValue` = `Bearer <new>`) and the Vercel variable together, then redeploy the portal.

**Email still needs SES.** Until production has `MAIL_TRANSPORT=ses` and a verified `MAIL_FROM` (with SES production
access), the job runs but emails only go to the server log.

**Pause or remove:** disable the rule (`events:DisableRule`) to pause. To remove: delete the rule's target, then the
rule, API destination, connection, and the IAM role's inline policy and role.

**Check it's working:** CloudWatch metrics for the rule (`Invocations`, `FailedInvocations`) in ap-southeast-1, or the
portal's function logs for `POST /api/jobs/outbox` returning 200.
