import pkg from "./package.json" with { type: "json" };
import { maxPick } from "./public/rules.js";

export const PRODUCTION_ORIGIN = "https://tripwire.mistystep.io";

const json = (schema) => ({ "application/json": { schema } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

const errorResponse = (description, schemaName = "ErrorResponse", headers) => ({
  description,
  ...(headers ? { headers } : {}),
  content: json(ref(schemaName)),
});

const originHeaderParam = {
  name: "Origin",
  in: "header",
  required: true,
  description:
    "Required even for sign-out. Must match the public or arrival origin.",
  schema: { type: "string", format: "uri" },
};

const optionalOriginHeaderParam = {
  name: "Origin",
  in: "header",
  required: false,
  description:
    "Optional for non-browser HTTP clients. When supplied, it must match the public or arrival origin.",
  schema: { type: "string", format: "uri" },
};

const authOriginHeaderParam = {
  ...optionalOriginHeaderParam,
  description:
    "With cookies, supply a trusted Origin (public or arrival origin). Better Auth also accepts a trusted Referer when Origin is absent. Callback URLs must be relative or trusted.",
};

const rangeHeaderParam = {
  name: "Range",
  in: "header",
  required: false,
  description: "Optional HTTP byte range (e.g. bytes=0-1 or bytes=0-65535).",
  schema: { type: "string", pattern: "^bytes=\\d*-\\d*$" },
};

const ifRangeHeaderParam = {
  name: "If-Range",
  in: "header",
  required: false,
  description: "Optional strong ETag validator for conditional byte-range fetches.",
  schema: { type: "string" },
};

const retryAfterHeader = {
  "Retry-After": {
    description: "Seconds to wait before retrying.",
    schema: { type: "integer", minimum: 1 },
  },
};

const filmOperation = (variant, method, sizeLabel) => ({
  operationId: `${method}Film${variant[0].toUpperCase()}${variant.slice(1)}`,
  summary:
    method === "head"
      ? `Probe ${variant} trailer MP4 metadata`
      : `Stream ${variant} trailer MP4 (${sizeLabel})`,
  description:
    "Serves the 30-second Tripwire trailer MP4 with HTTP byte-range support (200 full file, 206 partial slice, 416 unsatisfiable range).",
  tags: ["Media"],
  security: [],
  parameters: [rangeHeaderParam, ifRangeHeaderParam],
  responses: {
    200: {
      description:
        method === "head"
          ? "Video headers including Accept-Ranges and Content-Length."
          : "Full MP4 video stream.",
      headers: {
        "Accept-Ranges": {
          description: "Advertises byte-range support.",
          schema: { type: "string", enum: ["bytes"] },
        },
        "Content-Length": {
          description: "Size of the video in bytes.",
          schema: { type: "integer", minimum: 1 },
        },
      },
      ...(method === "get"
        ? {
            content: {
              "video/mp4": {
                schema: { type: "string", format: "binary" },
              },
            },
          }
        : {}),
    },
    ...(method === "get"
      ? {
          206: {
            description: "Requested byte range of the MP4 video.",
            headers: {
              "Accept-Ranges": {
                description: "Advertises byte-range support.",
                schema: { type: "string", enum: ["bytes"] },
              },
              "Content-Range": {
                description: "Byte range served (bytes start-end/total).",
                schema: { type: "string" },
              },
              "Content-Length": {
                description: "Length of the returned slice in bytes.",
                schema: { type: "integer", minimum: 1 },
              },
            },
            content: {
              "video/mp4": {
                schema: { type: "string", format: "binary" },
              },
            },
          },
          416: {
            description: "Requested byte range is outside the video size.",
            headers: {
              "Accept-Ranges": {
                description: "Advertises byte-range support.",
                schema: { type: "string", enum: ["bytes"] },
              },
              "Content-Range": {
                description: "Total size in bytes (bytes */total).",
                schema: { type: "string" },
              },
            },
          },
        }
      : {}),
    404: {
      description: "Trailer asset not found.",
      content: { "text/plain": { schema: { type: "string" } } },
    },
  },
});

const tableCommandBaseProps = {
  key: {
    type: "string",
    pattern: "^[a-f0-9-]{36}$",
    description:
      "Per-seat client UUID (36-character lowercase hex/hyphen UUIDv4). Authenticates the seat without cookies or accounts.",
  },
  version: {
    type: "integer",
    enum: [1, 2],
    description:
      "Protocol capability version. Pass 2 to enable the optional 5-second Rush clock (+1 speed bonus for all 3 answers).",
  },
};

const turnGuardProps = {
  code: {
    type: "string",
    minLength: 4,
    maxLength: 4,
    description: "Four-character Parlor room code (case-insensitive).",
  },
  cycle: {
    type: "integer",
    minimum: 0,
    description: "Current match cycle number for optimistic concurrency.",
  },
  turn: {
    type: "integer",
    minimum: 0,
    maximum: 7,
    description: "Current turn index within the lineup.",
  },
  phase: {
    $ref: "#/components/schemas/TablePhase",
  },
};

export function buildOpenApiSpec({
  origin = PRODUCTION_ORIGIN,
  version = pkg.version,
} = {}) {
  const normalizedOrigin = String(origin || PRODUCTION_ORIGIN).replace(/\/+$/, "");
  const isHttps = normalizedOrigin.startsWith("https://");
  const cookiePrefix = isHttps ? "__Secure-" : "";
  const sessionCookieName = `${cookiePrefix}better-auth.session_token`;
  const passkeyCookieName = `${cookiePrefix}better-auth.better-auth-passkey`;
  const servers =
    normalizedOrigin === PRODUCTION_ORIGIN
      ? [{ url: PRODUCTION_ORIGIN, description: "Production Tripwire server" }]
      : [
          { url: normalizedOrigin, description: "Current Tripwire server" },
          { url: PRODUCTION_ORIGIN, description: "Production Tripwire server" },
        ];

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Tripwire API",
      version: String(version).replace(/^v/, ""),
      summary:
        "Headless-by-Default JSON API for Tripwire, Misty Step's spoken prediction game for 4–8 friends.",
      description:
        "Complete HTTP contract for Tripwire. Live tables run guest-first on Cloudflare Durable Objects via POST /api/table using a client-generated seat UUID key (zero cookies, zero D1 queries on turn hot-paths). Optional passwordless player accounts (magic links and WebAuthn passkeys) live under /api/account* and /api/auth/*.",
      contact: {
        name: "Misty Step",
        url: "https://mistystep.io",
      },
      license: {
        name: "MIT",
        identifier: "MIT",
      },
    },
    servers,
    tags: [
      {
        name: "Discovery",
        description: "Health status, OpenAPI 3.1 contract, and plain-text agent guide.",
      },
      {
        name: "Table",
        description:
          "Guest-first live multiplayer table commands backed by Cloudflare Durable Objects.",
      },
      {
        name: "Account",
        description:
          "Optional player profile, completed game history sync, and passkey management.",
      },
      {
        name: "Auth",
        description:
          "Optional passwordless Better Auth endpoints (one-time email magic links, WebAuthn passkeys, and session lifecycle).",
      },
      {
        name: "Media",
        description: "Byte-range streaming endpoints for Tripwire trailer MP4 files.",
      },
    ],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Check service health and discovery links",
          description:
            "Returns service readiness, semantic version, deployment release SHA, optional sign-in capability flags, and links to /openapi.json and /llms.txt.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: {
              description: "Service is healthy.",
              content: json(ref("HealthResponse")),
            },
            405: errorResponse("Method not allowed."),
          },
        },
        head: {
          operationId: "headHealth",
          summary: "Probe service health headers",
          description: "Returns HTTP 200 headers for /api/health without a response body.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: { description: "Service is healthy." },
            405: errorResponse("Method not allowed."),
          },
        },
      },
      "/openapi.json": {
        get: {
          operationId: "getOpenApiSpec",
          summary: "Retrieve the OpenAPI 3.1.0 specification",
          description:
            "Returns this OpenAPI 3.1.0 JSON specification documenting every Tripwire endpoint, schema, and security scheme.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: {
              description: "OpenAPI 3.1.0 JSON document.",
              content: json({
                type: "object",
                required: ["openapi", "info", "paths"],
                properties: {
                  openapi: { type: "string", const: "3.1.0" },
                  info: { type: "object" },
                  paths: { type: "object" },
                },
              }),
            },
            405: errorResponse("Method not allowed."),
          },
        },
        head: {
          operationId: "headOpenApiSpec",
          summary: "Probe OpenAPI 3.1.0 specification headers",
          description: "Returns HTTP 200 headers for /openapi.json without a body.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: { description: "OpenAPI specification is available." },
            405: errorResponse("Method not allowed."),
          },
        },
      },
      "/llms.txt": {
        get: {
          operationId: "getLlmsGuide",
          summary: "Retrieve the plain-text agent workflow guide",
          description:
            "Returns a concise UTF-8 plain-text guide with exact curl workflows for creating/joining a table, submitting predictions, speaking, judging, and reading round/table results.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: {
              description: "Plain-text agent guide.",
              content: {
                "text/plain": {
                  schema: { type: "string" },
                },
              },
            },
            405: errorResponse("Method not allowed."),
          },
        },
        head: {
          operationId: "headLlmsGuide",
          summary: "Probe /llms.txt headers",
          description: "Returns HTTP 200 headers for /llms.txt without a body.",
          tags: ["Discovery"],
          security: [],
          responses: {
            200: { description: "Agent guide is available." },
            405: errorResponse("Method not allowed."),
          },
        },
      },
      "/api/table": {
        post: {
          operationId: "sendTableCommand",
          summary: "Execute a live table action or sync seat state",
          description:
            "Unified authoritative Durable Object command endpoint for creating/joining a room, polling seat state, locking secret predictions, running the 8s/5s speaker clock, judging answers (with optional synonym grouping), advancing turns, and leaving or resetting the table. Uses a per-seat UUID `key` in the JSON body; never reads cookies or D1. JSON body up to 6144 bytes. Per minute, 60 create/join attempts per IP and 2400 requests per IP and room. Creates and invalid traffic share a separate 2400 per IP per minute.",
          tags: ["Table"],
          security: [],
          parameters: [optionalOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("TableCommand")),
          },
          responses: {
            200: {
              description:
                "Command succeeded. Returns the caller's privacy-filtered seat projection (`room`), or `{ room: null }` after `leave`.",
              content: json(ref("TableResponse")),
            },
            400: errorResponse(
              "Invalid HTTP method, disallowed browser Origin, invalid or oversized JSON, wrong content type, missing UUID key, or malformed room code.",
            ),
            409: errorResponse(
              "Game rule or state-transition rejection (e.g. room closed, stale phase/turn, duplicate name, already locked, or non-host action).",
            ),
            429: errorResponse(
              "Per-room or per-IP rate limit exceeded. Wait Retry-After seconds before retrying.",
              "ErrorResponse",
              retryAfterHeader,
            ),
            503: errorResponse("Could not allocate a unique room code after retries."),
          },
        },
      },
      "/api/account": {
        get: {
          operationId: "getAccount",
          summary: "Read current optional account status, profile, and history",
          description:
            "Returns sign-in availability (`signIn`), plus the authenticated user, display handle, recent topics, completed games, and summary stats when a valid session cookie is present. Returns `user: null` cleanly for guests or when accounts are off.",
          tags: ["Account"],
          security: [{ SessionCookie: [] }, {}],
          responses: {
            200: {
              description: "Current guest or signed-in account state.",
              content: json(ref("AccountStateResponse")),
            },
            400: errorResponse("Invalid request."),
          },
        },
      },
      "/api/account/sync": {
        post: {
          operationId: "syncAccount",
          summary: "Merge guest display handle, recent topics, and completed games",
          description:
            "Idempotently merges browser/client guest state into the signed-in player's D1 account. Adopts `handle` only if the account does not yet have one, unions `recentTopics` newest-first, and upserts up to 100 validated completed game summaries (recomputing rank, won, and tied from standings).",
          tags: ["Account"],
          security: [{ SessionCookie: [] }],
          parameters: [originHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("AccountSyncRequest")),
          },
          responses: {
            200: {
              description: "Merged profile, up to 100 latest games, stats across those games, and sync counters.",
              content: json(ref("AccountSyncResponse")),
            },
            400: errorResponse("Missing/disallowed Origin or invalid JSON body (maximum 131072 bytes)."),
            401: errorResponse("Valid session cookie required."),
            429: errorResponse("Account writes share 2400 requests per IP per minute."),
            503: errorResponse("Optional accounts are not configured on this server."),
          },
        },
      },
      "/api/account/profile": {
        patch: {
          operationId: "updateAccountProfile",
          summary: "Update the signed-in player's display handle",
          description:
            "Validates and saves a 1–24 character display handle (without control or formatting characters) for the authenticated player.",
          tags: ["Account"],
          security: [{ SessionCookie: [] }],
          parameters: [originHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("ProfilePatchRequest")),
          },
          responses: {
            200: {
              description: "Updated player profile.",
              content: json(ref("ProfilePatchResponse")),
            },
            400: errorResponse(
              "Missing/disallowed Origin, invalid content-type, body over 1024 bytes, or handle outside 1–24 valid characters.",
            ),
            401: errorResponse("Valid session cookie required."),
            429: errorResponse("Account writes share 2400 requests per IP per minute."),
            503: errorResponse("Optional accounts are not configured on this server."),
          },
        },
      },
      "/api/account/passkeys/{id}": {
        delete: {
          operationId: "deleteAccountPasskey",
          summary: "Delete a registered passkey with lockout protection",
          description:
            "Deletes the specified passkey owned by the signed-in player. Refuses with HTTP 409 if it is the only sign-in method on a passkey-only account (no real email address).",
          tags: ["Account"],
          security: [{ SessionCookie: [] }],
          parameters: [
            originHeaderParam,
            {
              name: "id",
              in: "path",
              required: true,
              description: "Passkey identifier.",
              schema: {
                type: "string",
                pattern: "^[A-Za-z0-9_-]{1,64}$",
              },
            },
          ],
          responses: {
            200: {
              description: "Passkey deleted; returns remaining passkeys.",
              content: json(ref("DeletePasskeyResponse")),
            },
            400: errorResponse("Missing or disallowed Origin header."),
            401: errorResponse("Valid session cookie required."),
            404: errorResponse("Passkey not found for the signed-in user."),
            409: errorResponse(
              "Cannot remove the sole passkey on a passkey-only account.",
            ),
            429: errorResponse("Account writes share 2400 requests per IP per minute."),
            503: errorResponse("Optional accounts are not configured on this server."),
          },
        },
      },
      "/api/account/sign-out": {
        post: {
          operationId: "signOutAccount",
          summary: "Sign out of the current session via Tripwire account endpoint",
          description:
            "Revokes the current Better Auth session in D1 (if present) and clears the session cookie.",
          tags: ["Account"],
          security: [{ SessionCookie: [] }, {}],
          parameters: [originHeaderParam],
          responses: {
            200: {
              description: "Signed out and session cookie cleared.",
              content: json(ref("OkResponse")),
            },
            400: errorResponse("Missing or disallowed Origin header."),
            429: errorResponse("Account writes share 2400 requests per IP per minute."),
            503: errorResponse("Optional accounts are not configured on this server."),
          },
        },
      },
      "/api/auth/ok": {
        get: {
          operationId: "getAuthOk",
          summary: "Check Better Auth readiness",
          description: "Returns `{ ok: true }` when optional authentication is enabled.",
          tags: ["Auth"],
          security: [],
          responses: {
            200: {
              description: "Auth subsystem is ready.",
              content: json(ref("OkResponse")),
            },
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/get-session": {
        get: {
          operationId: "getAuthSession",
          summary: "Read the raw Better Auth session",
          description:
            "Returns the active `{ session, user }` object when a valid session cookie is supplied, or `null` when signed out.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }, {}],
          responses: {
            200: {
              description: "Active session and user, or null.",
              content: json(ref("AuthSessionResponse")),
            },
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/sign-out": {
        post: {
          operationId: "postAuthSignOut",
          summary: "Sign out via Better Auth",
          description: "Revokes the current session token and clears the session cookie.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }, {}],
          parameters: [authOriginHeaderParam],
          responses: {
            200: {
              description: "Session revoked.",
              content: json(ref("AuthSignOutResponse")),
            },
            400: errorResponse("Invalid request.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/sign-in/magic-link": {
        post: {
          operationId: "sendMagicLink",
          summary: "Send a one-time email sign-in link",
          description:
            "Sends a 10-minute single-use sign-in link via Cloudflare Email Sending (rate limited to 3 requests per 60 seconds per IP).",
          tags: ["Auth"],
          security: [],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("MagicLinkRequest")),
          },
          responses: {
            200: {
              description: "Magic link accepted and queued for delivery.",
              content: json(ref("MagicLinkResponse")),
            },
            400: errorResponse("Invalid email address or payload.", "AuthErrorResponse"),
            503: errorResponse("Sign-in or email sending is not configured on this server."),
          },
        },
      },
      "/api/auth/magic-link/verify": {
        get: {
          operationId: "verifyMagicLink",
          summary: "Verify a one-time email sign-in link token",
          description:
            "Consumes a single-use magic-link token, sets the signed Better Auth session cookie, and redirects to `callbackURL` (or `errorCallbackURL` on invalid/expired token).",
          tags: ["Auth"],
          security: [],
          parameters: [
            {
              name: "token",
              in: "query",
              required: true,
              description: "One-time magic link verification token from the sign-in email.",
              schema: { type: "string", minLength: 1 },
            },
            {
              name: "callbackURL",
              in: "query",
              required: false,
              description: "Relative URL to redirect to after successful verification.",
              schema: { type: "string" },
            },
            {
              name: "newUserCallbackURL",
              in: "query",
              required: false,
              description: "Optional redirect URL for first-time sign-in.",
              schema: { type: "string" },
            },
            {
              name: "errorCallbackURL",
              in: "query",
              required: false,
              description: "Optional redirect URL when verification fails or expires.",
              schema: { type: "string" },
            },
          ],
          responses: {
            200: {
              description: "Without callbackURL, returns session, user and a top-level session token.",
              headers: {
                "Set-Cookie": {
                  description: `Sets the signed ${sessionCookieName} session cookie.`,
                  schema: { type: "string" },
                },
              },
              content: json(ref("MagicLinkSession")),
            },
            302: {
              description:
                "Redirects to callbackURL (with Set-Cookie on success) or errorCallbackURL on failure.",
              headers: {
                Location: {
                  description: "Redirect destination URL.",
                  schema: { type: "string" },
                },
                "Set-Cookie": {
                  description: `Sets the signed ${sessionCookieName} session cookie when verification succeeds.`,
                  schema: { type: "string" },
                },
              },
            },
            400: errorResponse("Missing token or malformed query. Invalid or expired tokens redirect with an error.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/generate-register-options": {
        get: {
          operationId: "generatePasskeyRegisterOptions",
          summary: "Generate WebAuthn passkey registration options",
          description:
            "Creates a WebAuthn PublicKeyCredentialCreationOptions payload and sets the short-lived challenge cookie. Works both for signed-in users adding a passkey and for guests creating a fresh passkey-only account.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }, {}],
          parameters: [
            {
              name: "name",
              in: "query",
              required: false,
              description: "Optional human-friendly device passkey label.",
              schema: { type: "string" },
            },
            {
              name: "authenticatorAttachment",
              in: "query",
              required: false,
              description: "Optional WebAuthn attachment preference.",
              schema: { type: "string", enum: ["platform", "cross-platform"] },
            },
          ],
          responses: {
            200: {
              description: "WebAuthn registration options JSON.",
              headers: {
                "Set-Cookie": {
                  description: `Sets the signed ${passkeyCookieName} challenge cookie (Max-Age=300; HttpOnly; SameSite=Lax${isHttps ? "; Secure" : ""}).`,
                  schema: { type: "string" },
                },
              },
              content: json(ref("PasskeyRegistrationOptions")),
            },
            400: errorResponse("Invalid query parameters.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/verify-registration": {
        post: {
          operationId: "verifyPasskeyRegistration",
          summary: "Verify WebAuthn passkey registration attestation",
          description:
            "Validates the WebAuthn attestation response against the challenge cookie, stores the passkey in D1, and optionally creates a new passkey-only user and session when `createSession: true`.",
          tags: ["Auth"],
          security: [
            { PasskeyChallengeCookie: [], SessionCookie: [] },
            { PasskeyChallengeCookie: [] },
          ],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("PasskeyVerifyRegistrationRequest")),
          },
          responses: {
            200: {
              description: "Returns the passkey record. With createSession, also includes session and user.",
              headers: {
                "Set-Cookie": {
                  description: `Sets the signed ${sessionCookieName} session cookie when createSession is true.`,
                  schema: { type: "string" },
                },
              },
              content: json(ref("PasskeyRegistrationResult")),
            },
            400: errorResponse(
              "Missing challenge cookie or invalid attestation payload.",
              "AuthErrorResponse",
            ),
            401: errorResponse("Authentication required.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/generate-authenticate-options": {
        get: {
          operationId: "generatePasskeyAuthenticateOptions",
          summary: "Generate WebAuthn passkey authentication options",
          description:
            "Creates a WebAuthn PublicKeyCredentialRequestOptions payload and sets the short-lived challenge cookie for passwordless passkey sign-in.",
          tags: ["Auth"],
          security: [],
          responses: {
            200: {
              description: "WebAuthn authentication options JSON.",
              headers: {
                "Set-Cookie": {
                  description: `Sets the signed ${passkeyCookieName} challenge cookie (Max-Age=300; HttpOnly; SameSite=Lax${isHttps ? "; Secure" : ""}).`,
                  schema: { type: "string" },
                },
              },
              content: json(ref("PasskeyAuthenticationOptions")),
            },
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/verify-authentication": {
        post: {
          operationId: "verifyPasskeyAuthentication",
          summary: "Verify WebAuthn passkey sign-in assertion",
          description:
            "Validates the WebAuthn assertion response against the challenge cookie and stored passkey public key, then issues a signed session cookie.",
          tags: ["Auth"],
          security: [{ PasskeyChallengeCookie: [] }],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("PasskeyVerifyAuthenticationRequest")),
          },
          responses: {
            200: {
              description: "Passkey sign-in succeeded and session cookie issued.",
              headers: {
                "Set-Cookie": {
                  description: `Sets the signed ${sessionCookieName} session cookie.`,
                  schema: { type: "string" },
                },
              },
              content: json(ref("SignedInSession")),
            },
            400: errorResponse(
              "Missing challenge cookie or invalid WebAuthn assertion.",
              "AuthErrorResponse",
            ),
            401: errorResponse("Passkey not recognized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/list-user-passkeys": {
        get: {
          operationId: "listAuthUserPasskeys",
          summary: "List passkeys via Better Auth",
          description: "Returns all passkeys registered to the signed-in user.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          responses: {
            200: {
              description: "Array of passkey records.",
              content: json({
                type: "array",
                items: ref("PasskeyRecord"),
              }),
            },
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/delete-passkey": {
        post: {
          operationId: "deleteAuthPasskey",
          summary: "Delete a passkey via Better Auth",
          description:
            "Deletes a passkey belonging to the signed-in user. Like DELETE /api/account/passkeys/{id}, refuses to delete a passkey-only player’s last key.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("PasskeyDeleteRequest")),
          },
          responses: {
            200: {
              description: "Passkey deletion status.",
              content: json(ref("MagicLinkResponse")),
            },
            400: errorResponse("Invalid request.", "AuthErrorResponse"),
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            404: errorResponse("Passkey not found.", "AuthErrorResponse"),
            409: errorResponse("Only sign-in method left.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/passkey/update-passkey": {
        post: {
          operationId: "updateAuthPasskey",
          summary: "Rename a passkey via Better Auth",
          description: "Updates the display label of a passkey owned by the signed-in user.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("PasskeyUpdateRequest")),
          },
          responses: {
            200: {
              description: "Updated passkey record.",
              content: json({
                type: "object",
                required: ["passkey"],
                properties: { passkey: ref("PasskeyRecord") },
              }),
            },
            400: errorResponse("Invalid request.", "AuthErrorResponse"),
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            404: errorResponse("Passkey not found.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/update-user": {
        post: {
          operationId: "updateAuthUser",
          summary: "Update Better Auth user metadata",
          description:
            "Updates core Better Auth user fields (such as `name`) for the authenticated session.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("UpdateUserRequest")),
          },
          responses: {
            200: {
              description: "User updated.",
              content: json(ref("MagicLinkResponse")),
            },
            400: errorResponse("Invalid payload.", "AuthErrorResponse"),
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/list-sessions": {
        get: {
          operationId: "listAuthSessions",
          summary: "List active sessions for the signed-in user",
          description: "Returns all non-expired sessions associated with the authenticated user.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          responses: {
            200: {
              description: "Active sessions list.",
              content: json({
                type: "array",
                items: ref("SessionRecord"),
              }),
            },
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/revoke-session": {
        post: {
          operationId: "revokeAuthSession",
          summary: "Revoke a specific session token",
          description: "Revokes one session owned by the signed-in user by token.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          requestBody: {
            required: true,
            content: json(ref("RevokeSessionRequest")),
          },
          responses: {
            200: {
              description: "Session revocation status.",
              content: json(ref("MagicLinkResponse")),
            },
            400: errorResponse("Invalid payload.", "AuthErrorResponse"),
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/revoke-sessions": {
        post: {
          operationId: "revokeAllAuthSessions",
          summary: "Revoke all sessions for the signed-in user",
          description: "Revokes every active session belonging to the signed-in user.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          responses: {
            200: {
              description: "All sessions revoked.",
              content: json(ref("MagicLinkResponse")),
            },
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/api/auth/revoke-other-sessions": {
        post: {
          operationId: "revokeOtherAuthSessions",
          summary: "Revoke all other sessions except the current one",
          description:
            "Revokes every session belonging to the signed-in user except the caller's active session.",
          tags: ["Auth"],
          security: [{ SessionCookie: [] }],
          parameters: [authOriginHeaderParam],
          responses: {
            200: {
              description: "Other sessions revoked.",
              content: json(ref("MagicLinkResponse")),
            },
            401: errorResponse("Unauthorized.", "AuthErrorResponse"),
            503: errorResponse("Optional sign-in is not configured on this server."),
          },
        },
      },
      "/film/tall.mp4": {
        get: filmOperation("tall", "get", "vertical mobile edition"),
        head: filmOperation("tall", "head", "vertical mobile edition"),
      },
      "/film/wide.mp4": {
        get: filmOperation("wide", "get", "landscape desktop edition"),
        head: filmOperation("wide", "head", "landscape desktop edition"),
      },
    },
    components: {
      securitySchemes: {
        SessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: sessionCookieName,
          description:
            "Signed Better Auth session cookie set after magic-link verification or passkey authentication (`__Secure-better-auth.session_token` on HTTPS; `better-auth.session_token` on local HTTP).",
        },
        PasskeyChallengeCookie: {
          type: "apiKey",
          in: "cookie",
          name: passkeyCookieName,
          description:
            "Short-lived signed WebAuthn challenge cookie (Max-Age=300) issued by passkey registration or authentication option endpoints (`__Secure-better-auth.better-auth-passkey` on HTTPS; `better-auth.better-auth-passkey` on local HTTP).",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          required: ["error"],
          properties: {
            error: { type: "string" },
          },
          additionalProperties: false,
        },
        AuthErrorResponse: {
          type: "object",
          properties: {
            message: { type: "string" },
            code: { type: "string" },
            error: { type: "string" },
          },
          additionalProperties: true,
        },
        OkResponse: {
          type: "object",
          required: ["ok"],
          properties: {
            ok: { type: "boolean", const: true },
          },
          additionalProperties: false,
        },
        SignInStatus: {
          type: "object",
          required: ["on", "email"],
          properties: {
            on: {
              type: "boolean",
              description: "True when D1 and BETTER_AUTH_SECRET are configured.",
            },
            email: {
              type: "boolean",
              description: "True when Cloudflare Email Sending is also configured.",
            },
          },
          additionalProperties: false,
        },
        HealthLinks: {
          type: "object",
          required: ["openapi", "llms"],
          properties: {
            openapi: { type: "string", const: "/openapi.json" },
            llms: { type: "string", const: "/llms.txt" },
          },
          additionalProperties: false,
        },
        HealthResponse: {
          type: "object",
          required: [
            "ok",
            "service",
            "status",
            "environment",
            "version",
            "releaseVersion",
            "release",
            "signIn",
            "links",
          ],
          properties: {
            ok: { type: "boolean", const: true },
            service: { type: "string", const: "tripwire" },
            status: { type: "string", const: "ok" },
            environment: { type: "string", enum: ["production", "local"] },
            version: { type: "string" },
            releaseVersion: { type: "string" },
            release: { type: "string" },
            signIn: ref("SignInStatus"),
            links: ref("HealthLinks"),
          },
          additionalProperties: false,
        },
        TablePhase: {
          type: "string",
          enum: ["lobby", "predict", "ready", "talk", "judge", "reveal", "final"],
        },
        TableCreateCommand: {
          type: "object",
          required: ["key", "type", "name"],
          properties: {
            ...tableCommandBaseProps,
            type: { type: "string", const: "create" },
            code: {
              type: "string",
              description:
                "Optional ignored room code on create (the web client sends an empty string \"\").",
            },
            cycle: turnGuardProps.cycle,
            turn: turnGuardProps.turn,
            phase: turnGuardProps.phase,
            name: { type: "string", minLength: 1, maxLength: 24 },
            recent: {
              type: "array",
              description: "Optional newest-first list of recently seen topic IDs.",
              items: { type: "integer", minimum: 0 },
              maxItems: 1024,
            },
          },
          additionalProperties: false,
        },
        TableJoinCommand: {
          type: "object",
          required: ["key", "type", "code", "name"],
          properties: {
            ...tableCommandBaseProps,
            type: { type: "string", const: "join" },
            code: turnGuardProps.code,
            cycle: turnGuardProps.cycle,
            turn: turnGuardProps.turn,
            phase: turnGuardProps.phase,
            name: { type: "string", minLength: 1, maxLength: 24 },
            recent: {
              type: "array",
              description: "Optional newest-first list of recently seen topic IDs.",
              items: { type: "integer", minimum: 0 },
              maxItems: 1024,
            },
          },
          additionalProperties: false,
        },
        TableSyncCommand: {
          type: "object",
          required: ["key", "type", "code"],
          properties: {
            ...tableCommandBaseProps,
            type: { type: "string", const: "sync" },
            code: turnGuardProps.code,
            cycle: turnGuardProps.cycle,
            turn: turnGuardProps.turn,
            phase: turnGuardProps.phase,
          },
          additionalProperties: false,
        },
        TableLeaveCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "leave" },
          },
          additionalProperties: false,
        },
        TableRemoveCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase", "seat"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "remove" },
            seat: {
              type: "integer",
              minimum: 0,
              maximum: 7,
              description: "Seat index of another player to remove from the lobby.",
            },
          },
          additionalProperties: false,
        },
        TableResetCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "reset" },
          },
          additionalProperties: false,
        },
        TableStartCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "start" },
          },
          additionalProperties: false,
        },
        TablePickCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase", "word"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "pick" },
            word: {
              oneOf: [
                {
                  type: "integer",
                  minimum: 0,
                  maximum: 7,
                  description: "Quick-pick index (0–7) from the round's `words` list.",
                },
                {
                  type: "string",
                  minLength: 1,
                  maxLength: maxPick,
                  description: `Custom write-in prediction (1–${maxPick} characters after NFKC normalization and whitespace collapsing, containing at least one letter or number and no control/format/surrogate characters).`,
                },
              ],
            },
          },
          additionalProperties: false,
        },
        TableCloseCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "close" },
          },
          additionalProperties: false,
        },
        TableSpeakCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "speak" },
            rush: {
              type: "boolean",
              description:
                "True to wager the 5-second Rush clock (+1 bonus if all 3 answers count; requires allowRush=true).",
            },
          },
          additionalProperties: false,
        },
        TableSkipCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "skip" },
          },
          additionalProperties: false,
        },
        TableScoreCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase", "heard", "count"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "score" },
            heard: {
              type: "array",
              maxItems: 3,
              uniqueItems: true,
              description:
                "Distinct word indices from the host's judge `words` ballot that the speaker said (using each group's representative first index when grouped).",
              items: { type: "integer", minimum: 0 },
            },
            count: {
              type: "integer",
              minimum: 0,
              maximum: 3,
              description:
                "Total valid answers spoken (heard.length plus any off-list answers).",
            },
            groups: {
              type: "array",
              description:
                "Optional synonym groups combining two or more distinct word indices into one answer (first index becomes the representative).",
              items: {
                type: "array",
                minItems: 2,
                items: { type: "integer", minimum: 0 },
              },
            },
          },
          additionalProperties: false,
        },
        TableNextCommand: {
          type: "object",
          required: ["key", "type", "code", "cycle", "turn", "phase"],
          properties: {
            ...tableCommandBaseProps,
            ...turnGuardProps,
            type: { type: "string", const: "next" },
          },
          additionalProperties: false,
        },
        TableCommand: {
          oneOf: [
            ref("TableCreateCommand"),
            ref("TableJoinCommand"),
            ref("TableSyncCommand"),
            ref("TableLeaveCommand"),
            ref("TableRemoveCommand"),
            ref("TableResetCommand"),
            ref("TableStartCommand"),
            ref("TablePickCommand"),
            ref("TableCloseCommand"),
            ref("TableSpeakCommand"),
            ref("TableSkipCommand"),
            ref("TableScoreCommand"),
            ref("TableNextCommand"),
          ],
          discriminator: {
            propertyName: "type",
            mapping: {
              create: "#/components/schemas/TableCreateCommand",
              join: "#/components/schemas/TableJoinCommand",
              sync: "#/components/schemas/TableSyncCommand",
              leave: "#/components/schemas/TableLeaveCommand",
              remove: "#/components/schemas/TableRemoveCommand",
              reset: "#/components/schemas/TableResetCommand",
              start: "#/components/schemas/TableStartCommand",
              pick: "#/components/schemas/TablePickCommand",
              close: "#/components/schemas/TableCloseCommand",
              speak: "#/components/schemas/TableSpeakCommand",
              skip: "#/components/schemas/TableSkipCommand",
              score: "#/components/schemas/TableScoreCommand",
              next: "#/components/schemas/TableNextCommand",
            },
          },
        },
        TablePerson: {
          type: "object",
          required: ["id", "name", "score", "here", "locked"],
          properties: {
            id: { type: "integer", minimum: 0, maximum: 7 },
            name: { type: "string" },
            score: { type: "integer", minimum: 0 },
            here: { type: "boolean" },
            locked: { type: "boolean" },
          },
          additionalProperties: false,
        },
        RoundResult: {
          type: "object",
          required: ["heard", "count", "delta", "bonus"],
          properties: {
            heard: {
              type: "array",
              items: { type: "integer", minimum: 0 },
            },
            count: { type: "integer", minimum: 0, maximum: 3 },
            delta: {
              type: "object",
              description: "Points awarded this turn, keyed by seat index string.",
              additionalProperties: { type: "integer", minimum: 0 },
            },
            bonus: { type: "integer", enum: [0, 1] },
            groups: {
              type: "array",
              items: {
                type: "array",
                minItems: 2,
                items: { type: "integer", minimum: 0 },
              },
            },
            skipped: { type: "boolean" },
          },
          additionalProperties: false,
        },
        TableRoomView: {
          type: "object",
          required: [
            "me",
            "now",
            "expires",
            "code",
            "host",
            "cycle",
            "turn",
            "phase",
            "lineup",
            "people",
            "seconds",
            "allowRush",
          ],
          properties: {
            me: { type: "integer", minimum: 0, maximum: 7 },
            now: { type: "integer" },
            expires: { type: "integer" },
            code: { type: "string", minLength: 4, maxLength: 4 },
            host: { type: "integer", minimum: -1, maximum: 7 },
            cycle: { type: "integer", minimum: 0 },
            turn: { type: "integer", minimum: 0, maximum: 7 },
            phase: ref("TablePhase"),
            lineup: {
              type: "array",
              items: { type: "integer", minimum: 0, maximum: 7 },
            },
            people: {
              type: "array",
              items: ref("TablePerson"),
            },
            prompt: {
              type: "string",
              description:
                "Current turn prompt. Hidden from the active speaker during predict/ready.",
            },
            topicId: {
              type: "integer",
              minimum: 0,
              description: "Deck index of the current topic (same visibility as prompt).",
            },
            words: {
              type: "array",
              items: { type: "string" },
              description:
                "Privacy-filtered word list: 8 quick picks (plus caller's own write-in) for listeners in predict/ready; full ballot for host in judge; grouped final ballot for everyone in reveal.",
            },
            suggestions: {
              type: "array",
              description:
                "Advisory synonym pairs `[wordIndexA, wordIndexB]` shown only to the host during judge.",
              items: {
                type: "array",
                minItems: 2,
                maxItems: 2,
                items: { type: "integer", minimum: 0 },
              },
            },
            pick: {
              type: "integer",
              minimum: 0,
              description: "Caller's own locked word index when visible.",
            },
            pickWord: {
              type: "string",
              description:
                "Caller's own sealed word during talk (for 'Check my pick') without revealing other seats.",
            },
            ends: {
              type: "integer",
              minimum: 0,
              description:
                "Epoch ms deadline for this turn. Absent before the first deal, zero before speech, retained through reveal and final.",
            },
            seconds: { type: "integer", enum: [5, 8] },
            allowRush: { type: "boolean" },
            picks: {
              type: "object",
              description:
                "All locked picks keyed by seat index string; present only during reveal.",
              additionalProperties: { type: "integer", minimum: 0 },
            },
            result: ref("RoundResult"),
          },
          additionalProperties: false,
        },
        TableResponse: {
          type: "object",
          required: ["room"],
          properties: {
            room: {
              oneOf: [ref("TableRoomView"), { type: "null" }],
            },
          },
          additionalProperties: false,
        },
        PasskeySummary: {
          type: "object",
          required: ["id", "name", "deviceType", "createdAt"],
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            deviceType: { type: "string" },
            createdAt: { type: ["integer", "null"] },
          },
          additionalProperties: false,
        },
        AccountUser: {
          type: "object",
          required: ["id", "email", "createdAt", "passkeys"],
          properties: {
            id: { type: "string" },
            email: {
              type: ["string", "null"],
              description: "Verified email address, or null for passkey-only accounts.",
            },
            createdAt: { type: "integer" },
            passkeys: {
              type: "array",
              items: ref("PasskeySummary"),
            },
          },
          additionalProperties: false,
        },
        PlayerProfile: {
          type: "object",
          required: ["handle", "recentTopics", "updatedAt"],
          properties: {
            handle: { type: "string", maxLength: 24 },
            recentTopics: {
              type: "array",
              items: { type: "integer", minimum: 0 },
            },
            updatedAt: { type: "integer", minimum: 0 },
          },
          additionalProperties: false,
        },
        GameStanding: {
          type: "object",
          required: ["seat", "name", "score"],
          properties: {
            seat: { type: "integer", minimum: 0, maximum: 7 },
            name: { type: "string", minLength: 1, maxLength: 24 },
            score: { type: "integer", minimum: 0, maximum: 500 },
          },
          additionalProperties: false,
        },
        CompletedGame: {
          type: "object",
          required: [
            "id",
            "code",
            "cycle",
            "finishedAt",
            "seat",
            "handle",
            "score",
            "rank",
            "won",
            "tied",
            "players",
          ],
          properties: {
            id: { type: "string", pattern: "^[A-Za-z0-9_-]{6,64}$" },
            code: { type: "string", minLength: 4, maxLength: 4 },
            cycle: { type: "integer", minimum: 1, maximum: 999 },
            finishedAt: { type: "integer" },
            seat: { type: "integer", minimum: 0, maximum: 7 },
            handle: { type: "string", minLength: 1, maxLength: 24 },
            score: { type: "integer", minimum: 0, maximum: 500 },
            rank: { type: "integer", minimum: 1, maximum: 8 },
            won: { type: "boolean" },
            tied: { type: "boolean" },
            players: {
              type: "array",
              minItems: 4,
              maxItems: 8,
              items: ref("GameStanding"),
            },
          },
          additionalProperties: false,
        },
        CompletedGameInput: {
          type: "object",
          required: ["id", "code", "cycle", "finishedAt", "seat", "players"],
          properties: {
            id: { type: "string", pattern: "^[A-Za-z0-9_-]{6,64}$" },
            code: { type: "string", minLength: 4, maxLength: 4 },
            cycle: { type: "integer", minimum: 1, maximum: 999 },
            finishedAt: { type: "integer" },
            seat: { type: "integer", minimum: 0, maximum: 7 },
            handle: { type: "string" },
            score: { type: "integer" },
            rank: { type: "integer" },
            won: { type: "boolean" },
            tied: { type: "boolean" },
            players: {
              type: "array",
              minItems: 4,
              maxItems: 8,
              items: ref("GameStanding"),
            },
          },
          additionalProperties: true,
        },
        PlayerStats: {
          type: "object",
          required: ["games", "wins", "ties", "bestScore", "totalPoints"],
          properties: {
            games: { type: "integer", minimum: 0 },
            wins: { type: "integer", minimum: 0 },
            ties: { type: "integer", minimum: 0 },
            bestScore: { type: "integer", minimum: 0 },
            totalPoints: { type: "integer", minimum: 0 },
          },
          additionalProperties: false,
        },
        AccountStateResponse: {
          type: "object",
          required: ["signIn", "user", "profile", "games", "stats"],
          properties: {
            signIn: ref("SignInStatus"),
            user: { oneOf: [ref("AccountUser"), { type: "null" }] },
            profile: { oneOf: [ref("PlayerProfile"), { type: "null" }] },
            games: {
              type: "array",
              items: ref("CompletedGame"),
            },
            stats: { oneOf: [ref("PlayerStats"), { type: "null" }] },
          },
          additionalProperties: false,
        },
        AccountSyncRequest: {
          type: "object",
          properties: {
            handle: { type: "string", minLength: 1, maxLength: 24 },
            recentTopics: {
              type: "array",
              items: { type: "integer", minimum: 0 },
            },
            games: {
              type: "array",
              maxItems: 100,
              items: ref("CompletedGameInput"),
            },
          },
          additionalProperties: false,
        },
        AccountSyncResponse: {
          type: "object",
          required: [
            "ok",
            "user",
            "profile",
            "games",
            "stats",
            "adoptedHandle",
            "addedGames",
          ],
          properties: {
            ok: { type: "boolean", const: true },
            user: ref("AccountUser"),
            profile: ref("PlayerProfile"),
            games: {
              type: "array",
              items: ref("CompletedGame"),
            },
            stats: ref("PlayerStats"),
            adoptedHandle: { type: "boolean" },
            addedGames: { type: "integer", minimum: 0 },
          },
          additionalProperties: false,
        },
        ProfilePatchRequest: {
          type: "object",
          required: ["handle"],
          properties: {
            handle: { type: "string", minLength: 1, maxLength: 24 },
          },
          additionalProperties: false,
        },
        ProfilePatchResponse: {
          type: "object",
          required: ["ok", "profile"],
          properties: {
            ok: { type: "boolean", const: true },
            profile: ref("PlayerProfile"),
          },
          additionalProperties: false,
        },
        DeletePasskeyResponse: {
          type: "object",
          required: ["ok", "passkeys"],
          properties: {
            ok: { type: "boolean", const: true },
            passkeys: {
              type: "array",
              items: ref("PasskeySummary"),
            },
          },
          additionalProperties: false,
        },
        AuthUser: {
          type: "object",
          required: ["id", "email", "name", "emailVerified", "createdAt", "updatedAt"],
          properties: {
            id: { type: "string" },
            email: {
              type: "string",
              description: "Raw Better Auth email. Passkey-only accounts use a placeholder ending in @passkey.invalid. Use /api/account for display.",
            },
            name: { type: "string" },
            emailVerified: { type: "boolean" },
            createdAt: { type: "string" },
            updatedAt: { type: "string" },
          },
        },
        SignedInSession: {
          type: "object",
          required: ["session", "user"],
          properties: { session: ref("SessionRecord"), user: ref("AuthUser") },
        },
        AuthSessionResponse: {
          oneOf: [ref("SignedInSession"), { type: "null" }],
        },
        MagicLinkSession: {
          type: "object",
          required: ["token", "session", "user"],
          properties: {
            token: { type: "string" },
            session: ref("SessionRecord"),
            user: ref("AuthUser"),
          },
        },
        PasskeyRegistrationResult: {
          allOf: [
            ref("PasskeyRecord"),
            {
              type: "object",
              properties: { session: ref("SessionRecord"), user: ref("AuthUser") },
              dependentRequired: { session: ["user"], user: ["session"] },
            },
          ],
        },
        AuthSignOutResponse: {
          type: "object",
          required: ["success"],
          properties: {
            success: { type: "boolean" },
          },
          additionalProperties: true,
        },
        MagicLinkRequest: {
          type: "object",
          required: ["email"],
          properties: {
            email: { type: "string", format: "email" },
            name: { type: "string" },
            callbackURL: { type: "string" },
            newUserCallbackURL: { type: "string" },
            errorCallbackURL: { type: "string" },
          },
          additionalProperties: false,
        },
        MagicLinkResponse: {
          type: "object",
          required: ["status"],
          properties: {
            status: { type: "boolean" },
          },
          additionalProperties: true,
        },
        PasskeyRegistrationOptions: {
          type: "object",
          required: ["challenge", "rp", "user"],
          properties: {
            challenge: { type: "string" },
            rp: {
              type: "object",
              properties: {
                name: { type: "string" },
                id: { type: "string" },
              },
              additionalProperties: true,
            },
            user: {
              type: "object",
              properties: {
                id: { type: "string" },
                name: { type: "string" },
                displayName: { type: "string" },
              },
              additionalProperties: true,
            },
          },
          additionalProperties: true,
        },
        PasskeyAuthenticationOptions: {
          type: "object",
          required: ["challenge", "rpId"],
          properties: {
            challenge: { type: "string" },
            rpId: { type: "string" },
            timeout: { type: "integer" },
            userVerification: { type: "string" },
          },
          additionalProperties: true,
        },
        PasskeyVerifyRegistrationRequest: {
          type: "object",
          required: ["response"],
          properties: {
            response: {
              type: "object",
              description: "WebAuthn RegistrationResponseJSON from the authenticator.",
              additionalProperties: true,
            },
            name: { type: "string" },
            createSession: {
              type: "boolean",
              description: "Pass true when registering a passkey-only guest account.",
            },
          },
          additionalProperties: false,
        },
        PasskeyVerifyAuthenticationRequest: {
          type: "object",
          required: ["response"],
          properties: {
            response: {
              type: "object",
              description: "WebAuthn AuthenticationResponseJSON from the authenticator.",
              additionalProperties: true,
            },
          },
          additionalProperties: false,
        },
        PasskeyRecord: {
          type: "object",
          required: ["id", "userId", "publicKey", "credentialID", "counter", "deviceType", "backedUp"],
          properties: {
            id: { type: "string" },
            name: { type: ["string", "null"] },
            publicKey: { type: "string" },
            userId: { type: "string" },
            credentialID: { type: "string" },
            counter: { type: "integer" },
            deviceType: { type: "string" },
            backedUp: { type: "boolean" },
            createdAt: { type: ["string", "null"] },
          },
          additionalProperties: true,
        },
        PasskeyDeleteRequest: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
          additionalProperties: false,
        },
        PasskeyUpdateRequest: {
          type: "object",
          required: ["id", "name"],
          properties: {
            id: { type: "string" },
            name: { type: "string", minLength: 1 },
          },
          additionalProperties: false,
        },
        UpdateUserRequest: {
          type: "object",
          properties: {
            name: { type: "string" },
            image: { type: ["string", "null"] },
          },
          additionalProperties: false,
        },
        SessionRecord: {
          type: "object",
          required: ["id", "token", "userId", "expiresAt"],
          properties: {
            id: { type: "string" },
            token: { type: "string" },
            userId: { type: "string" },
            expiresAt: { type: "string" },
            createdAt: { type: "string" },
            updatedAt: { type: "string" },
            ipAddress: { type: ["string", "null"] },
            userAgent: { type: ["string", "null"] },
          },
          additionalProperties: true,
        },
        RevokeSessionRequest: {
          type: "object",
          required: ["token"],
          properties: {
            token: { type: "string", minLength: 1 },
          },
          additionalProperties: false,
        },
      },
    },
  };

  // The same middleware runs for every enabled Better Auth operation.
  for (const [path, methods] of Object.entries(spec.paths)) {
    if (!path.startsWith("/api/auth/")) continue;
    const { responses } = methods.post ?? methods.get;
    if (methods.post || path === "/api/auth/magic-link/verify") {
      responses[403] = errorResponse(
        "Missing or untrusted request origin with cookies, or untrusted callback URL.",
        "AuthErrorResponse",
      );
    }
    const limit = path.includes("/magic-link") ? "3 per 60 seconds" : "100 per 10 seconds";
    responses[429] = errorResponse(
      `Rate limited per IP and path (${limit}).`,
      "AuthErrorResponse",
      { "X-Retry-After": retryAfterHeader["Retry-After"] },
    );
  }
  return spec;
}
