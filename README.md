# Tripwire

[Play with friends](https://tripwire.mistystep.io) or [try both roles](https://tripwire.mistystep.io/?practice). Four to eight people play in one room, one phone each. No account required. No voice capture.

Read how to [set up a room](intent/rooms.md), [play and score](intent/rules.md) and [play on a phone](intent/mobile.md). The [full set of promises](intent/) includes optional accounts, privacy and terms. [Scheduled visitor walks](automations/simulacra/) map each promise to a player and an observer check. The [Blurt contract](intent/design/contract.md) records the art direction. The [release orders](automations/) cover delayed suggestions, shared Wi-Fi and offline play alongside foundations, studio-craft and game-design.

## Predictions and repeat play

Listen for a friend’s favorite phrase. Tap one of eight suggestions or write up to 36 characters. The host sees the extra answers after time runs out. The reveal names the predictors. In the first practice game, count “shoes” and “sneakers” together on your turn. Then try writing “butterfly” on Wren’s turn.

## The host’s ruling

Choose **Count as one** to mark a suggested pair, or **Group words** to choose any two or more wordings. **Split** separates them again before reveal. Grouping combines the predictors and counts the spoken answer once. Server validation rejects overlapping or invalid groups and multiple marks for a single group. The host’s unsubmitted marks live on their screen.

Common equivalents come from 240 groups in `aliases.js`. During the clock an uncovered write-in can trigger one background batch of up to 32 comparisons with Cloudflare Clef 2. It receives the topic and an unlabeled menu of answers, without seat names, room codes, scores or vote counts. The model never marks a word. Only the judging host receives suggestions. When the call fails, finishes too late or exhausts the shared limit of 8,000 comparisons per UTC month, built-in suggestions and manual rulings remain available. One reserved Durable Object keeps the month and comparison count. It receives no player content.

A threshold of 0.86 was selected on 40 labeled pairs. A separate 20-pair check caught eight of ten positives and suggested zero of ten negatives. This was an editorial test of the target pairs in a wider ballot. It does not measure agreement among real players.

The live deck holds 1,024 topics. New rooms combine recent topic IDs from participating browsers. The dealer exhausts unseen topics first and favors a change of subject. Once everyone’s combined history covers the deck, the dealer draws among the oldest available topics. Clearing site data or using a different browser leaves the previous history behind. Practice has its own short scripts.

## Blurt

[Meet the mouths](https://tripwire.mistystep.io/?cast). Tripwire opens in Blurt. Each player keeps one mouth, determined by their existing seat index. Tapping a mouth in the cast plays its own short synthesized sound. During a game every prediction has the same cue. No new room data is needed.

The custom title and characters are SVG. [Bangers by Vernon Adams](https://github.com/googlefonts/bangers) is served locally under the [SIL Open Font License](public/bangers/OFL.txt) for comic calls and short labels. Manaburn supplies the text faces, components, springs and theme system.

## Design playground

[Explore eight editions](https://tripwire.mistystep.io/playground). Browse the artwork by part, compare two editions on the same turn, or combine the cover, logo, avatars, backdrop, palette and clock. Save a favorite on this device or share a link. Use **Try a turn** for a rehearsal or **Play with friends** to open the game in that design.

Each edition in `public/editions/` defines original SVG artwork and two palettes. The `look` parameter names a base edition, optionally followed by overrides in the order above, separated by dots. Omitted parts inherit the cover edition. Links and QR codes carry that choice. Joining by typing a code keeps the joining player’s own design. Rooms never store an edition or a favorite.

## Optional player accounts

Players never need an account to create or join a Tripwire table. Returning players can optionally sign in via a one-time email link (Cloudflare Email Sending) or a device passkey (Better Auth over D1 `tripwire-auth`) to carry their display handle, seen topics, and completed game summaries across devices. Guests who finish a game can upgrade in one tap and keep their handle and recent session history. Table turns in Durable Objects never touch D1.

## Development

Use Node 24. Run `npm ci`, `npx wrangler d1 migrations apply tripwire-auth --local`, `npm test`, then `npm run dev -- --local` for offline judging. Omit `--local` only for an authorized live model check. Open separate browser profiles for different seats. Check the revision at `/api/health`.

The Worker routes a room code to a single SQLite Durable Object. [Parlor](vendor/parlor/UPSTREAM) owns name, code, seat, presence, host and match selection policies. A random key per room restores a seat on refresh. The server projects private views and enforces the deadline. The table settles speech. Rooms expire after four hours.

Clients advertise support for five-second turns. Only a new game in which everyone supports the option enables it. Existing games, deadlines, keys and scores stay valid. The order of old deck entries is persistent. Append new prompts at the end of the entire deck. Blank lines divide topic families. Check the browser history limit and Worker body bound when expanding the deck. The two-turn practice game runs locally with scripted friends and the same scoring function.

[Manaburn](public/manaburn/UPSTREAM) supplies the fonts, theme, studio mark, springs and tokens. [QR Code Generator](public/qr/UPSTREAM) encodes invite links locally. Each pinned source has an adjacent license. Sound is synthesized in the browser.

## Checking the release build

Wrangler runs `npm run build` automatically through its custom build command. The generated `dist/` keeps the public URLs and gives the game a bundled script and stylesheet. Only paths under `/assets/<digest>/` are immutable. The page and service worker stay revalidatable. The generated offline list includes lazy QR and passkey chunks and excludes room data and film.

With local Wrangler running, use `npm run test:chrome -- http://127.0.0.1:8787 /tmp/tripwire-shots` for the two practice roles, grouping, replay and exit in Chrome at 1440, 390 and 320 px. The second argument is an optional screenshot directory. Check for a single document and steady scroll. For the foundations Live Feel order use `.practice` on the verified HTTPS preview. Check the five-second trace, year-long immutable headers and conditional GETs. Record the preview revision alongside the cold and warm timings.

## Release

From an authorized shell run `npx wrangler d1 migrations apply tripwire-auth --remote` and `npm run deploy -- --var RELEASE:$(git rev-parse HEAD)` on the tested commit. Verify the health revision and play a complete game through a rematch. Check both durations, a reload, duplicate predictions, a steal and an off-list answer. Use Wrangler rollback to the preceding compatible version if needed. Keep the Table binding, migration history and stored rooms intact.

## Phones and offline practice

Choose **Get the app** at home or in Settings. Installation opens the home screen. Return to a live seat from the same browser or installed app while its key is available. Some phones keep app and browser storage separate. Share invite and Copy link contain only a public room link and optional design. Share my score includes the player's points and a link to the game home.

The service worker keeps a versioned copy of public game files. Room requests always go to the server. After changing a cached file run `node test/offline.test.js --refresh` before testing. If the Blurt artwork changes, run `node scripts/icons.mjs` first in a Boat environment with Playwright, headless Chrome and ImageMagick.
