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
  - Non-browser HTTP clients may omit the \`Origin\` header; if \`Origin\` is sent, it must match \`${base}\`.
  - Every response is privacy-filtered to the caller's seat: the active speaker never receives \`prompt\` or \`words\` during \`predict\`/\`ready\`, and listeners never see other seats' picks until \`reveal\`.
  - Mutations after \`create\`/\`join\`/\`sync\` require optimistic concurrency fields: \`cycle\`, \`turn\`, and \`phase\`.
  - Rooms expire after 4 hours. Rate limits are isolated per IP+room for normal traffic and per IP for entries/invalid probes; HTTP \`429\` responses include \`Retry-After\`.
- **Optional Accounts (\`/api/account*\`, \`/api/auth/*\`):** Passwordless email magic links and WebAuthn passkeys using Better Auth cookies: session cookie \`${sessionCookieName}\` (\`__Secure-better-auth.session_token\` on HTTPS, \`better-auth.session_token\` on local HTTP) and WebAuthn challenge cookie \`${passkeyCookieName}\` (\`__Secure-better-auth.better-auth-passkey\` on HTTPS, \`better-auth.better-auth-passkey\` on local HTTP).
  - Mutations under \`/api/account/*\` require \`Origin: ${base}\` and a valid session cookie (except \`POST /api/account/sign-out\`, which is idempotent).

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
- \`GET /api/account\` — Read sign-in status, authenticated user, profile, completed games, and stats.
- \`POST /api/account/sync\` — Merge guest handle, recent topics, and up to 100 completed games.
- \`PATCH /api/account/profile\` — Update display handle (1–24 chars).
- \`DELETE /api/account/passkeys/{id}\` — Remove a passkey (409 guard prevents removing the sole sign-in method on a passkey-only account).
- \`POST /api/account/sign-out\` — Revoke session and clear session cookie.

### Optional Passwordless Auth (Better Auth)
- \`GET /api/auth/ok\` — Auth subsystem health probe.
- \`GET /api/auth/get-session\` — Raw Better Auth session + user or \`null\`.
- \`POST /api/auth/sign-out\` — Revoke session via Better Auth.
- \`POST /api/auth/sign-in/magic-link\` — Send one-time 10-minute email sign-in link (3/60s IP limit).
- \`GET /api/auth/magic-link/verify\` — Verify \`?token=...\` magic link and issue session cookie.
- \`GET /api/auth/passkey/generate-register-options\` — Create WebAuthn registration options and set the \`${passkeyCookieName}\` challenge cookie.
- \`POST /api/auth/passkey/verify-registration\` — Verify WebAuthn registration attestation against \`${passkeyCookieName}\`.
- \`GET /api/auth/passkey/generate-authenticate-options\` — Create WebAuthn authentication options and set the \`${passkeyCookieName}\` challenge cookie.
- \`POST /api/auth/passkey/verify-authentication\` — Verify WebAuthn sign-in assertion and issue session cookie.
- \`GET /api/auth/passkey/list-user-passkeys\` — List user passkeys.
- \`POST /api/auth/passkey/delete-passkey\` — Delete passkey via Better Auth.
- \`POST /api/auth/passkey/update-passkey\` — Rename passkey via Better Auth.
- \`POST /api/auth/update-user\` — Update Better Auth user fields.
- \`GET /api/auth/list-sessions\` — List active user sessions.
- \`POST /api/auth/revoke-session\` — Revoke one session by token.
- \`POST /api/auth/revoke-sessions\` — Revoke all user sessions.
- \`POST /api/auth/revoke-other-sessions\` — Revoke all other user sessions.

### Media
- \`GET /film/tall.mp4\` (\`HEAD\` supported) — 30s vertical trailer MP4 with HTTP byte-range support.
- \`GET /film/wide.mp4\` (\`HEAD\` supported) — 30s landscape trailer MP4 with HTTP byte-range support.
`;
}
