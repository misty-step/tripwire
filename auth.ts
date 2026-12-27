// Optional passwordless sign-in on self-hosted MIT Better Auth over D1:
// one-time email sign-in links via Cloudflare Email Sending and device passkeys.
// Kept completely off Durable Object turn hot-paths.
import { APIError, createAuthEndpoint } from "better-auth/api";
import { deletePasskeyForUser } from "./accounts.ts";
import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";

export interface SendEmailBinding {
  send(message: {
    from: { email: string; name?: string };
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
}

export interface AuthEnv {
  DB?: D1Database;
  /** Signs session cookies. Sign-in stays cleanly off until configured. */
  BETTER_AUTH_SECRET?: string;
  /** Cloudflare Email Sending binding and verified sender address. */
  EMAIL?: SendEmailBinding;
  EMAIL_FROM?: string;
  /** Public origin when a reverse proxy forwards a different arrival origin. */
  ORIGIN?: string;
}

export type MailSender = (to: string, link: string) => Promise<unknown>;

const sendViaCloudflare =
  (env: AuthEnv): MailSender =>
  async (to, link) => {
    if (!env.EMAIL || !env.EMAIL_FROM) {
      throw new Error("Email sign-in is not configured.");
    }
    return env.EMAIL.send({
      from: { email: env.EMAIL_FROM, name: "Tripwire" },
      to,
      subject: "Your Tripwire sign-in link",
      text: `Open this link to sign in to Tripwire. It works once, for the next ten minutes.\n\n${link}\n\nIf you didn't ask for it, you can ignore this email.`,
      html: `<p>Open this link to sign in to Tripwire. It works once, for the next ten minutes.</p><p><a href="${link}">Sign in to Tripwire</a></p><p>If you didn't ask for it, you can ignore this email.</p>`,
    });
  };

/** Accounts created with a passkey alone have no email address. Better Auth
 * requires a unique email field on every user row, so passkey-only accounts
 * receive a reserved unroutable placeholder that is never shown to players. */
const PASSKEY_PLACEHOLDER_DOMAIN = "@passkey.invalid";
const FRESH_PASSKEY_PREFIX = "new:";

/** Returns the player's real email address, or null for a passkey-only account. */
export function visibleEmail(email: string | null | undefined): string | null {
  if (!email || email.endsWith(PASSKEY_PLACEHOLDER_DOMAIN)) return null;
  return email;
}

/** Whether optional accounts and email sign-in links are active here. */
export function signInStatus(env: AuthEnv): { on: boolean; email: boolean } {
  const on = Boolean(env.DB && env.BETTER_AUTH_SECRET);
  return {
    on,
    email: Boolean(on && env.EMAIL && env.EMAIL_FROM),
  };
}

/** Resolve public and arrival origins for a request. */
export function originsFor(
  request: Request,
  env: AuthEnv,
): { origin: string; arrives: string } {
  const arrives = new URL(request.url).origin;
  const origin = env.ORIGIN || arrives;
  return { origin, arrives };
}

export function createAuth(
  env: AuthEnv,
  origin: string,
  arrives = origin,
  mail: MailSender = sendViaCloudflare(env),
) {
  const trustedOrigins = origin === arrives ? [origin] : [origin, arrives];
  const passkeys = passkey({
    rpID: new URL(origin).hostname,
    rpName: "Tripwire",
    origin: trustedOrigins.length === 1 ? origin : trustedOrigins,
    registration: {
      // A guest can create an account with just a device passkey.
      // The user row is created only after WebAuthn verification succeeds.
      requireSession: false,
      resolveUser: () => ({
        id: FRESH_PASSKEY_PREFIX + crypto.randomUUID(),
        name: "Tripwire player",
      }),
      afterVerification: async ({ ctx, user }) => {
        if (!user.id.startsWith(FRESH_PASSKEY_PREFIX)) return;
        const created = await ctx.context.internalAdapter.createUser(
          {
            name: "",
            email: crypto.randomUUID() + PASSKEY_PLACEHOLDER_DOMAIN,
            emailVerified: false,
          },
          { method: "passkey" },
        );
        return { userId: created.id };
      },
    },
  });
  // Retain Better Auth's body validation, session and ownership middleware,
  // origin checks and rate limits on its native passkey route.
  const remove = passkeys.endpoints.deletePasskey;
  const guardedDelete = createAuthEndpoint(remove.path, remove.options, async (ctx) => {
    const { user } = ctx.context.session;
    const outcome = await deletePasskeyForUser(
      env.DB!,
      user.id,
      ctx.body.id,
      Boolean(visibleEmail(user.email)),
    );
    if (!outcome.ok) {
      throw new APIError(outcome.status === 409 ? "CONFLICT" : "NOT_FOUND", {
        message: outcome.error,
      });
    }
    return ctx.json({ status: true });
  });

  return betterAuth({
    database: env.DB!,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: origin,
    trustedOrigins,
    basePath: "/api/auth",
    session: {
      expiresIn: 60 * 60 * 24 * 90,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    plugins: [
      magicLink({
        expiresIn: 600,
        storeToken: "hashed",
        rateLimit: { window: 60, max: 3 },
        sendMagicLink: ({ email, url }) => mail(email, url).then(() => {}),
      }),
      {
        ...passkeys,
        endpoints: { ...passkeys.endpoints, deletePasskey: guardedDelete },
      },
    ],
  });
}

export type TripwireAuth = ReturnType<typeof createAuth>;

/** Exact Better Auth routes exposed by Tripwire's passwordless account setup. */
export const AUTH_ROUTES = [
  { method: "GET", path: "/api/auth/ok" },
  { method: "GET", path: "/api/auth/get-session" },
  { method: "POST", path: "/api/auth/sign-out" },
  { method: "POST", path: "/api/auth/sign-in/magic-link" },
  { method: "GET", path: "/api/auth/magic-link/verify" },
  { method: "GET", path: "/api/auth/passkey/generate-register-options" },
  { method: "POST", path: "/api/auth/passkey/verify-registration" },
  { method: "GET", path: "/api/auth/passkey/generate-authenticate-options" },
  { method: "POST", path: "/api/auth/passkey/verify-authentication" },
  { method: "GET", path: "/api/auth/passkey/list-user-passkeys" },
  { method: "POST", path: "/api/auth/passkey/delete-passkey" },
  { method: "POST", path: "/api/auth/passkey/update-passkey" },
  { method: "POST", path: "/api/auth/update-user" },
  { method: "GET", path: "/api/auth/list-sessions" },
  { method: "POST", path: "/api/auth/revoke-session" },
  { method: "POST", path: "/api/auth/revoke-sessions" },
  { method: "POST", path: "/api/auth/revoke-other-sessions" },
] as const;

const SUPPORTED_AUTH_PATHS = new Set<string>(AUTH_ROUTES.map((r) => r.path));

/** Returns true when pathname matches one of Tripwire's active Better Auth routes. */
export function isSupportedAuthPath(pathname: string): boolean {
  return SUPPORTED_AUTH_PATHS.has(pathname);
}
