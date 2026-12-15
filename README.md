# Tripwire

[Play Tripwire](https://tripwire.mistystep.io) with 4–8 people at a table. Create a room, share its link or code, and have everyone join from their own phone. There is no voice capture. See [the rules](SPEC.md).

## Development

With Node 24, run `npm ci`, `npm test`, then `npm run dev`. Use separate browser profiles to take different seats. Health and revision are available at `/api/health`.

The Worker routes each code to a single SQLite Durable Object. Parlor core owns name, code, seat, presence, host and match selection policies. A room-scoped random browser key restores the seat on refresh. The server projects each private view. The table settles spoken answers. The four-hour alarm expires the game. [Parlor](vendor/parlor/UPSTREAM) and [Manaburn](public/manaburn/UPSTREAM) are pinned upstream sources with adjacent licenses.

## Release

From an authorized shell run `npm run deploy -- --var RELEASE:$(git rev-parse HEAD)` on the tested commit. Verify the health revision and play a complete game through a rematch. For future updates, use Wrangler rollback to the preceding compatible version. Keep the Table binding, migration history and stored rooms intact.
