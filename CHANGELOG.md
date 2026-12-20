# Changelog

## 1.2.0 — 2026-12-20

Published standalone Privacy Policy (`/privacy`) and Terms of Service (`/terms`) pages in Tripwire's Blurt visual theme, added the repository MIT `LICENSE`, published the live release version on `/api/health`, and refreshed vendored Manaburn and Parlor dependencies.

- Added standalone `/privacy` (`public/privacy.html`) and `/terms` (`public/terms.html`) pages styled with Tripwire's Blurt palette and Manaburn Light/Dark tokens (`public/legal.css`), linked from the main and playground footers with 390px/320px phone ergonomics.
- Reflected Tripwire's actual product behavior in plain English: instant guest tables with 4-hour room expiry, no voice capture or ad tracking, optional passwordless email-link and passkey accounts (Better Auth on Cloudflare D1), unlabeled write-in matching helper, fair-play rules, State of Tennessee governing law, and honest manual account-deletion instructions via `hello@mistystep.io`.
- Added root MIT `LICENSE` (`Copyright (c) 2026 Misty Step`).
- Added semantic `version` and `releaseVersion` (`v1.2.0`) to `/api/health` alongside the commit `release` SHA (`package.json`, `router.js`).
- Refreshed vendored Manaburn (`76431a8`) and Parlor (`bb55df3`) to latest `master` and updated the offline service worker snapshot.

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
