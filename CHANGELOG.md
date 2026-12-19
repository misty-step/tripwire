# Changelog

## 1.1.0 — 2026-12-19

Players can now optionally create a passwordless Tripwire account to keep their display name, seen topics, and completed game history across devices—while instant guest tables stay completely untouched.

- Added self-hosted MIT Better Auth (`better-auth`, `@better-auth/passkey`) backed by Cloudflare D1 (`tripwire-auth`, `migrations/0001_accounts.sql`) and Cloudflare Email Sending (`EMAIL`, `tripwire@forms.mistystep.io`).
- Supported one-time email sign-in links, device passkey sign-in, passkey-only account creation, and passkey management (with lockout protection so a passkey-only player cannot remove their sole passkey).
- Added guest-to-account upgrade from the Final Scores screen or Account view, preserving the player's display handle, completed game summaries (validated server-side without storing private predictions), and recent seen topic history across devices.
- Kept `/api/table` and the `Table` Durable Object turn hot-paths completely free of D1 reads, writes, or session lookups so guest table play remains instant and zero-friction.
- Added a dedicated Account & Game History view (`/?account`) matching Tripwire's Blurt visual identity with OS Light/Dark parity and 390px/320px mobile ergonomics.
- Refreshed vendored Manaburn and Parlor files to latest `master` and updated the offline service worker snapshot.

## 1.0.0

- Initial public release of Tripwire on Blurt with 4–8 player Parlor tables, 1,024 topics, host answer grouping, 5-second rush turns, PWA offline rehearsal, and the 30-second launch film.
