import pkg from "./package.json" with { type: "json" };
import { PRODUCTION_ORIGIN } from "./openapi.js";
import { maxPick } from "./public/rules.js";

export function buildLlmsTxt({
  origin = PRODUCTION_ORIGIN,
  version = pkg.version,
} = {}) {
  const base = String(origin || PRODUCTION_ORIGIN).replace(/\/+$/, "");
  const cleanVersion = String(version).replace(/^v/, "");
  const isHttps = base.startsWith("https://");
  const cookiePrefix = isHttps ? "__Secure-" : "";
  const sessionCookieName = `${cookiePrefix}better-auth.session_token`;
  const passkeyCookieName = `${cookiePrefix}better-auth.better-auth-passkey`;
  return `# Tripwire

> Spoken prediction party game for 4–8 friends around one table, built by Misty Step.
> Live multiplayer tables run guest-first via JSON over Cloudflare Durable Objects with zero cookies or accounts required.

- Base URL: ${base}
- Version: v${cleanVersion}
- Health: ${base}/api/health
- OpenAPI 3.1.0 Spec: ${base}/openapi.json
- Agent Guide: ${base}/llms.txt

## Authentication & Privacy Model

- **Live Table (\`POST /api/table\`):** Guest-first, no cookies, no login. Each player generates a 36-character lowercase UUIDv4 \`key\` (matching \`^[a-f0-9-]{36}$\`) and sends it in every JSON command body.
  - Non-browser HTTP clients may omit the \`Origin\` header; if \`Origin\` is sent, it must match the public or arrival origin.
  - Every response is privacy-filtered to the caller's seat: the active speaker never receives \`prompt\` or \`words\` during \`predict\`/\`ready\`, and listeners never see other seats' picks until \`reveal\`.
  - Mutations after \`create\`/\`join\`/\`sync\` require optimistic concurrency fields: \`cycle\`, \`turn\`, and \`phase\`.
  - Rooms expire 4 hours after creation. Maximum JSON body 6144 bytes. Per minute, allow 60 create/join attempts per IP and 2400 requests per IP and room. Creates and invalid requests share a separate 2400 per IP per minute. HTTP \`429\` responses include \`Retry-After\`.
- **Optional Accounts (\`/api/account*\`, \`/api/auth/*\`):** Passwordless email magic links and WebAuthn passkeys using Better Auth cookies: session cookie \`${sessionCookieName}\` (\`__Secure-better-auth.session_token\` on HTTPS, \`better-auth.session_token\` on local HTTP) and WebAuthn challenge cookie \`${passkeyCookieName}\` (\`__Secure-better-auth.better-auth-passkey\` on HTTPS, \`better-auth.better-auth-passkey\` on local HTTP).
  - Account writes require \`Origin: ${base}\` (or the arrival origin), even on sign-out. Include the session cookie except for idempotent sign-out. Writes share 2400 requests per IP per minute.
  - For Better Auth POSTs with cookies (including a challenge), send the same trusted Origin. Better Auth also accepts a trusted Referer if Origin is absent. Use relative or trusted callback URLs. Rate limits per IP per path are 100 requests per 10 seconds, except magic-link send and verification, each 3 per 60 seconds. Keep the cookie jar between steps.
  - Never share seat keys, sessions, challenge cookies or private views. Table, account and auth responses use Cache-Control: no-store.

## Handling errors

- Table and account errors return JSON \`{ "error": "..." }\`. Expect 400 for malformed or oversized input or a rejected Origin, 401 for a missing account session, 404 for a missing key, 409 for a rejected move or last-passkey removal, 429 for throttling, and 503 for unavailable accounts or room allocation failure. On a stale move, sync first and check the new phase before acting.
- Better Auth errors generally return \`message\` and sometimes \`code\`. Check for 400 on invalid input, 401 without a valid session or assertion, 403 on origin or callback rejection, 404 for an unknown passkey, 409 for the last key and 429 with \`X-Retry-After\` in seconds. Disabled sign-in or email returns 503 with \`error\`.

## End-to-End Agent Game Loop (\`POST /api/table\`)

Every command is \`POST ${base}/api/table\` with \`Content-Type: application/json\`. Pass \`"version": 2\` on all seats to enable the optional 5-second Rush clock (+1 speed bonus for all 3 answers).

### 1. Check health
\`\`\`bash
curl -s ${base}/api/health
\`\`\`

### 2. Create a room (Host, seat 0)
\`\`\`bash
HOST_KEY=$(uuidgen | tr '[:upper:]' '[:lower:]')
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$HOST_KEY\\",\\"type\\":\\"create\\",\\"name\\":\\"Ava\\",\\"version\\":2}"
\`\`\`
Save \`room.code\` (4 characters, e.g. \`ABCD\`).

### 3. Join 3–7 more seats (total 4–8 players)
\`\`\`bash
P1_KEY=$(uuidgen | tr '[:upper:]' '[:lower:]')
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$P1_KEY\\",\\"type\\":\\"join\\",\\"code\\":\\"ABCD\\",\\"name\\":\\"Ben\\",\\"version\\":2}"
\`\`\`
Repeat for players 2 and 3 (\`$P2_KEY\`, \`$P3_KEY\`).

### 4. Start the cycle (Host only)
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$HOST_KEY\\",\\"type\\":\\"start\\",\\"code\\":\\"ABCD\\",\\"cycle\\":0,\\"turn\\":0,\\"phase\\":\\"lobby\\",\\"version\\":2}"
\`\`\`
The table enters \`phase: "predict"\` with \`cycle: 1\`, \`turn: 0\`, and \`lineup: [0, 1, 2, 3]\`. The active speaker is \`lineup[turn]\`.

### 5. Sync each listener to read the prompt and 8 quick-pick words
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$P1_KEY\\",\\"type\\":\\"sync\\",\\"code\\":\\"ABCD\\",\\"version\\":2}"
\`\`\`
Listeners receive \`room.prompt\` and \`room.words\` (8 quick-pick strings). The speaker receives neither.

### 6. Submit predictions (Listeners)
Send \`word\` as an integer quick-pick index \`0..7\` OR a custom write-in string (1–${maxPick} chars after trimming/whitespace collapsing, containing letters or numbers):
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$P1_KEY\\",\\"type\\":\\"pick\\",\\"code\\":\\"ABCD\\",\\"cycle\\":1,\\"turn\\":0,\\"phase\\":\\"predict\\",\\"word\\":0,\\"version\\":2}"
\`\`\`
Write-in example: \`"word": "sneakers"\`.
Once all listeners lock in (or the host sends \`"type": "close"\` with at least 1 locked pick), \`phase\` advances to \`"ready"\`.

### 7. Start the speaker clock (Active Speaker only)
Set \`"rush": false\` for 8 seconds, or \`"rush": true\` for 5 seconds (+1 bonus if all 3 answers count; requires \`allowRush: true\`):
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$HOST_KEY\\",\\"type\\":\\"speak\\",\\"code\\":\\"ABCD\\",\\"cycle\\":1,\\"turn\\":0,\\"phase\\":\\"ready\\",\\"rush\\":false,\\"version\\":2}"
\`\`\`
The table enters \`phase: "talk"\` with \`room.prompt\` now visible to the speaker and deadline \`room.ends\` (epoch ms).

### 8. Wait for timer expiry and read the host judge ballot
Poll \`type: "sync"\` once \`now >= ends\`. \`phase\` automatically transitions to \`"judge"\`.
The host receives \`room.words\` (the 8 quick picks plus any distinct write-ins) and optional advisory synonym pairs \`room.suggestions\` (\`[[indexA, indexB], ...]\`).

### 9. Score the turn (Host only)
Provide \`heard\` (distinct indices from \`room.words\` that the speaker said, up to 3), \`count\` (total valid spoken answers \`0..3\`, including off-list answers), and optional \`groups\` (arrays of \`>=2\` word indices to count as one answer, using each group's first index in \`heard\`):
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$HOST_KEY\\",\\"type\\":\\"score\\",\\"code\\":\\"ABCD\\",\\"cycle\\":1,\\"turn\\":0,\\"phase\\":\\"judge\\",\\"heard\\":[0,1],\\"count\\":3,\\"groups\\":[],\\"version\\":2}"
\`\`\`
The table enters \`phase: "reveal"\`. Every seat's \`sync\` now includes \`room.picks\`, \`room.words\`, \`room.result\` (\`heard\`, \`count\`, \`delta\`, \`bonus\`, optional \`groups\`/\`skipped\`), and updated \`room.people[].score\`.

### 10. Advance turns and finish
Host sends \`type: "next"\` from \`phase: "reveal"\`:
\`\`\`bash
curl -s -X POST ${base}/api/table \\
  -H 'Content-Type: application/json' \\
  -d "{\\"key\\":\\"$HOST_KEY\\",\\"type\\":\\"next\\",\\"code\\":\\"ABCD\\",\\"cycle\\":1,\\"turn\\":0,\\"phase\\":\\"reveal\\",\\"version\\":2}"
\`\`\`
To check scores, give the speaker one point per valid answer plus the Rush bonus. For each marked answer with exactly one correct listener, transfer one point from the speaker to that listener. Multiple correct listeners for one answer leave that point with the speaker. Use the seat-indexed result.delta to check each change.

After the final speaker in \`lineup\`, \`phase\` becomes \`"final"\`. From \`"final"\`, the host can send \`type: "start"\` for a rematch or \`type: "reset"\` to return to \`"lobby"\`.

Other table commands:
- \`type: "close"\` (Host, \`phase: "predict"\`, >=1 pick locked): advance to \`"ready"\` early.
- \`type: "skip"\` (Host, \`phase: "predict"\` or \`"ready"\`): skip turn with 0 points awarded (\`result.skipped: true\`).
- \`type: "remove"\` (Host, \`phase: "lobby"\`, with \`seat\` index): remove another player from the lobby.
- \`type: "reset"\` (Host, any phase): return the table to \`"lobby"\` and zero scores.
- \`type: "leave"\` (Any player, \`phase: "lobby"\`): leave the room (returns \`{"room": null}\`).

## Complete Endpoint Reference

### Discovery
- \`GET /api/health\` (\`HEAD\` supported) — Service health, semantic version, release SHA, sign-in flags, and discovery links.
- \`GET /openapi.json\` (\`HEAD\` supported) — OpenAPI 3.1.0 JSON specification.
- \`GET /llms.txt\` (\`HEAD\` supported) — This plain-text agent guide.

### Live Table
- \`POST /api/table\` — Execute any of the 13 table commands (\`create\`, \`join\`, \`sync\`, \`leave\`, \`remove\`, \`reset\`, \`start\`, \`pick\`, \`close\`, \`speak\`, \`skip\`, \`score\`, \`next\`).

### Optional Player Account (Cookie Session + Same-Origin \`Origin\` on Mutations)
- \`GET /api/account\` — Returns signIn, user, profile, games and stats. Guests get null user, profile and stats and an empty games array. Signed-in totals cover the latest 100 summaries. Passkey-only players have null email here and a placeholder in raw auth data.
- \`POST /api/account/sync\` — Send handle, recentTopics (newest first) and up to 100 completed games as JSON (131072 bytes maximum). Returns ok, user, profile, games, stats, adoptedHandle and addedGames. Invalid summaries are skipped. Omit private picks.
- \`PATCH /api/account/profile\` — Send JSON with handle (1–24 chars, 1024 bytes maximum per request). Returns ok and profile.
- \`DELETE /api/account/passkeys/{id}\` — Returns ok and remaining passkeys. The only key of a passkey-only account is protected (409).
- \`POST /api/account/sign-out\` — Revoke session and clear session cookie. Returns ok.

### Optional Passwordless Auth (Better Auth)
- \`GET /api/auth/ok\` — Auth subsystem health probe.
- \`GET /api/auth/get-session\` — Raw Better Auth session + user or \`null\`.
- \`POST /api/auth/sign-out\` — Revoke session via Better Auth. Returns success.
- \`POST /api/auth/sign-in/magic-link\` — Send email and optional callbackURL. Returns status. Link works once for 10 minutes.
- \`GET /api/auth/magic-link/verify\` — Verify \`?token=...\` magic link and issue session cookie. Redirects (302) with callbackURL, otherwise returns token, session and user. Invalid links redirect with an error.
- \`GET /api/auth/passkey/generate-register-options\` — Create WebAuthn registration options and set the \`${passkeyCookieName}\` challenge cookie (300 seconds).
- \`POST /api/auth/passkey/verify-registration\` — Send the WebAuthn attestation in response, with optional name. Returns a passkey record. Set createSession to true for guest signup to also receive session, user and a session cookie. Keep \`${passkeyCookieName}\`.
- \`GET /api/auth/passkey/generate-authenticate-options\` — Create WebAuthn authentication options and set the \`${passkeyCookieName}\` challenge cookie (300 seconds).
- \`POST /api/auth/passkey/verify-authentication\` — Send the WebAuthn assertion in response. Returns session and user and sets the session cookie.
- \`GET /api/auth/passkey/list-user-passkeys\` — List user passkeys.
- \`POST /api/auth/passkey/delete-passkey\` — Send id. Returns status or 409 for a passkey-only player’s last key.
- \`POST /api/auth/passkey/update-passkey\` — Send id and name. Returns the updated passkey under passkey.
- \`POST /api/auth/update-user\` — Update name or image. Returns status.
- \`GET /api/auth/list-sessions\` — Returns an array of active sessions.
- \`POST /api/auth/revoke-session\` — Revoke one session by token. Returns status.
- \`POST /api/auth/revoke-sessions\` — Revoke all user sessions. Returns status.
- \`POST /api/auth/revoke-other-sessions\` — Revoke all other user sessions. Returns status.

### Media
GET returns 200 for a complete film, 206 with Content-Range for a single byte range or 416 with bytes */size for an unsatisfiable range. HEAD returns headers only.
- \`GET /film/tall.mp4\` (\`HEAD\` supported) — 30s vertical trailer MP4 with HTTP byte-range support.
- \`GET /film/wide.mp4\` (\`HEAD\` supported) — 30s landscape trailer MP4 with HTTP byte-range support.
`;
}
