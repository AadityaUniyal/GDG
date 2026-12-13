# AWS cost guardrails

The account is on the **Paid** plan, so AWS charges the card for anything the credits don't cover. No AWS
setting can stop that outright. These guardrails get as close as AWS allows. They live in `us-east-1` (Budgets
is global).

| Piece | What it does |
|---|---|
| Budget `Zero-Spend-Budget` (counts credits) | Emails at $0.01 of spend not covered by credits. At **$1** it also publishes to the SNS topic `budget-kill-switch`. |
| SNS `budget-kill-switch` → Lambda `budget-kill-switch` | Stops every running EC2 instance and every available RDS instance or cluster in every region. Code: [handler.py](handler.py). Role: `budget-kill-switch` (describe and stop only). |
| Budget `Credits-Running-Low` (gross, 2026-12-13 → 2027-12-31) | Emails when usage since 2026-12-13 passes $88.77, i.e. about $25 of the $113.77 credits left. |
| Budget `Monthly-Usage-Watch` (gross, monthly) | Emails when one month's usage is forecast to pass, or does pass, $15. |

## Limits (read before relying on it)

- **Billing data is delayed by hours.** Budgets refresh a few times a day, so a few dollars can reach the card
  before the switch fires.
- **Stopping isn't deleting.** EBS volumes, snapshots, RDS storage, Elastic IPs and S3 keep billing.
  **Lightsail bills stopped instances at the full rate**, and the switch doesn't touch Lightsail.
- **RDS restarts itself** 7 days after being stopped.
- **The switch doesn't block new resources.** Blocking with IAM policies doesn't work on the root user.
- **Not covered by credits:** check your credit terms. Usually AWS Marketplace, domain registration, paid support
  and upfront reservations.

## Test it (safe)

Publish `{"dryRun": true}` to the topic, or invoke the function with that payload. It lists what it would stop
and stops nothing. Logs: CloudWatch `/aws/lambda/budget-kill-switch` (kept for 30 days).

## Remove it

Delete the $1 notification on `Zero-Spend-Budget`, then delete the Lambda, SNS topic, IAM role and log group,
all named `budget-kill-switch`.
