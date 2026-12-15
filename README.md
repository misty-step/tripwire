# Tripwire

[Play with friends](https://tripwire.mistystep.io) or [try both roles](https://tripwire.mistystep.io/?practice). Four to eight people play in one room, one phone each. No account or voice capture. Read the [rules](SPEC.md), [product brief](PRODUCT.md) and [design](DESIGN.md).

## Development

Use Node 24. Run `npm ci`, `npm test`, then `npm run dev`. Open separate browser profiles for different seats. Check the revision at `/api/health`.

The Worker routes a room code to a single SQLite Durable Object. [Parlor](vendor/parlor/UPSTREAM) owns name, code, seat, presence, host and match selection policies. A random key per room restores a seat on refresh. The server projects private views and enforces the deadline. The table settles speech. Rooms expire after four hours.

Clients advertise support for five-second turns. Only a new game in which everyone supports the option enables it. Existing games, deadlines, keys and scores stay valid. The order of old deck entries is persistent. Append new prompts. The two-turn practice game runs locally with scripted friends and the same scoring function.

[Manaburn](public/manaburn/UPSTREAM) supplies the fonts, theme, studio mark, springs and tokens. [QR Code Generator](public/qr/UPSTREAM) encodes invite links locally. Each pinned source has an adjacent license. Sound is synthesized in the browser.

## Release

From an authorized shell run `npm run deploy -- --var RELEASE:$(git rev-parse HEAD)` on the tested commit. Verify the health revision and play a complete game through a rematch. Check both durations, a reload, duplicate predictions, a steal and an off-list answer. Use Wrangler rollback to the preceding compatible version if needed. Keep the Table binding, migration history and stored rooms intact.
