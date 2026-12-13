# Vercel → AWS access (OIDC role)

Created 2026-12-13 in account 145023097151. No AWS keys are stored in Vercel: each function exchanges
its Vercel OIDC token for 1-hour credentials.

| Piece | Value |
|---|---|
| IAM OIDC provider | `arn:aws:iam::145023097151:oidc-provider/oidc.vercel.com/aaditya-uniyals-projects` (audience `https://vercel.com/aaditya-uniyals-projects`) |
| Role | `arn:aws:iam::145023097151:role/GdgGeuPortalVercelRole` |
| Who may assume it | Vercel project `gdg-geu-portal`, environments **production** and **preview** only (not development) |
| Inline policy `portal-backend` | `bedrock:InvokeModel` / `InvokeModelWithResponseStream` on the `apac.amazon.nova-lite-v1:0` inference profile, and on Nova Lite in the APAC regions *only when called through that profile*; `ses:SendEmail` / `SendRawEmail` from SES identities in ap-south-1 |
| Not allowed | Every other model, S3, EC2, IAM, everything else |

Vercel env (production + preview): `AWS_ROLE_ARN`, `BUDDY_AI=bedrock`, `BUDDY_AWS_REGION=ap-south-1`.
Code: `modules/buddy/server.ts` uses `@vercel/oidc-aws-credentials-provider` when `AWS_ROLE_ARN` and
`VERCEL` are set; locally it uses the default AWS credential chain.

When S3 uploads are built, add a statement scoped to that one bucket. The AWS kill switch does not
stop Bedrock or SES: the bot's daily cap (`BUDDY_DAILY_CAP`, table `bot_usage`) is the spending guard.
