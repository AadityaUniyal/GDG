import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { authAccounts, authSessions, authVerifications, userRoles, users } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { authProviders } from "./providers";

const googleConfigured = authProviders.google;
/** Local-only email+password sign-in so contributors can work without Google OAuth credentials. */
const devLoginEnabled = authProviders.devLogin;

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
  },
  plugins: [nextCookies()], // must stay last
});

