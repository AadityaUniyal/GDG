import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { authAccounts, authSessions, authVerifications, userRoles, users } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { ensureOwnerAdmin, parseOwnerEmails } from "./owner";
import { authProviders } from "./providers";

const googleConfigured = authProviders.google;
/** Local-only email+password sign-in so contributors can work without Google OAuth credentials. */
const devLoginEnabled = authProviders.devLogin;
/** Emails that always hold admin (OWNER_EMAILS, comma-separated). Read once at boot. */
const owners = parseOwnerEmails(process.env.OWNER_EMAILS);

/** Grant admin to an owner email on sign-in. Never blocks sign-in: a failure is logged and retried next time. */
async function bootstrapOwner(userId: string) {
  if (owners.size === 0) return;
  try {
    const [user] = await db
      .select({ id: users.id, email: users.email, emailVerified: users.emailVerified })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (user) await ensureOwnerAdmin(db, user, { owners, allowUnverified: devLoginEnabled });
  } catch (err) {
    console.error("owner admin bootstrap failed", err);
  }
}

export const auth = betterAuth({
  appName: "GDG on Campus GEU",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: users, session: authSessions, account: authAccounts, verification: authVerifications },
  }),
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : undefined,
  emailAndPassword: { enabled: devLoginEnabled },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days, rolling
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    user: {
      create: {
        // DB has CHECK (email = lower(email)).
        before: async (user) => ({ data: { ...user, email: user.email.toLowerCase() } }),
        // Every new account starts as a plain member. Higher roles are granted by a lead (audited).
        after: async (user) => {
          await db.insert(userRoles).values({ userId: user.id, role: "member" }).onConflictDoNothing();
        },
      },
    },
    session: {
      create: {
        // A soft-deleted account can't sign in again (returning false refuses the new session).
        before: async (session) => {
          const [row] = await db.select({ deletedAt: users.deletedAt }).from(users).where(eq(users.id, session.userId)).limit(1);
          return row?.deletedAt ? false : undefined;
        },
        // Every sign-in (including the first) makes sure an OWNER_EMAILS account is admin.
        after: async (session) => {
          await bootstrapOwner(session.userId);
        },
      },
    },
  },
  plugins: [nextCookies()], // must stay last
});

