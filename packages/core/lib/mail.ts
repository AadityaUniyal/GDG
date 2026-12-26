/**
 * Outgoing email. Two transports:
 *  - "console" (default): prints the email to the server log. Local dev and tests, so nothing is sent by accident.
 *  - "ses": Amazon SES v2. On Vercel, AWS_ROLE_ARN switches to short-lived credentials from Vercel's OIDC token
 *    (the same role Byte uses); elsewhere the default AWS chain. Never keys in the repo. Needs a verified sender identity, and SES production access to email anyone.
 *
 * No `server-only` import: the outbox runner script (tsx) uses this too.
 */
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";

export type MailMessage = { to: string; subject: string; text: string; html: string };
export type Mailer = { name: string; send(msg: MailMessage): Promise<{ id: string }> };

export function consoleMailer(log: (s: string) => void = console.log): Mailer {
  return {
    name: "console",
    async send(msg) {
      log(`\n📧 [console mailer] To: ${msg.to}\n   Subject: ${msg.subject}\n${msg.text.replace(/^/gm, "   ")}\n`);
      return { id: `console-${Date.now()}` };
    },
  };
}

export function sesMailer(opts: { from: string; region?: string; configurationSet?: string }): Mailer {
  // Bounded: a hung SES call must not outlive the outbox row's lock (see outbox-worker.ts), or another
  // worker reclaims the row and the email goes out twice.
  // The SES identities and the role's send permission live in ap-south-1; Vercel's own AWS_REGION is not that.
  const region = opts.region ?? "ap-south-1";
  const roleArn = process.env.AWS_ROLE_ARN;
  const client = new SESv2Client({
    region,
    ...(roleArn && process.env.VERCEL ? { credentials: awsCredentialsProvider({ roleArn, roleSessionName: "gdg-portal-mail", clientConfig: { region } }) } : {}),
    maxAttempts: 2,
    requestHandler: { connectionTimeout: 5_000, requestTimeout: 15_000 },
  });
  return {
    name: "ses",
    async send(msg) {
      const res = await client.send(
        new SendEmailCommand({
          FromEmailAddress: opts.from,
          Destination: { ToAddresses: [msg.to] },
          ConfigurationSetName: opts.configurationSet,
          Content: {
            Simple: {
              Subject: { Data: msg.subject, Charset: "UTF-8" },
              Body: { Text: { Data: msg.text, Charset: "UTF-8" }, Html: { Data: msg.html, Charset: "UTF-8" } },
            },
          },
        }),
      );
      return { id: res.MessageId ?? "ses-unknown" };
    },
  };
}

export function mailerFromEnv(env: NodeJS.ProcessEnv = process.env): Mailer {
  if (env.MAIL_TRANSPORT === "ses") {
    if (!env.MAIL_FROM) throw new Error("MAIL_FROM is required when MAIL_TRANSPORT=ses");
    return sesMailer({ from: env.MAIL_FROM, region: env.SES_REGION, configurationSet: env.SES_CONFIGURATION_SET });
  }
  return consoleMailer();
}
