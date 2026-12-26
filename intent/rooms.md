# Getting a table together

1. **Play as guests.** Four to eight people join a Parlor room on their own phones. A host shares a link, QR or four-character code. Everyone connected when the deal starts speaks once, in seat order.

   No installation, account, microphone or shared screen is required. New players join in the lobby. A rematch takes a fresh count of connected players.

2. **Give returning friends fresh topics.** Deal fresh topics across rematches and new rooms, using the returning devices’ recent topic history while fresh choices remain. Keep topic IDs as private as topics. Clearing site data clears local history.

   Combine the players’ histories even when the host changes. Prefer a change of subject among unseen cards. When the deck runs out, draw from the oldest available topics.

3. **Keep the same game through interruptions.** Server time, private views, roster and scoring are authoritative. A room-scoped key restores the seat on refresh. A connected player can inherit host duties. Rooms expire after four hours. No audio is recorded.

   During a game only a connected participant in the deal can take over. Returning from the background shows the remaining server time. Preserve live keys, deadlines, scores, deal order and topic IDs across releases.

4. **Two tables can share Wi-Fi.** Two full eight-player tables behind one IP address can poll normally without exhausting each other’s allowance. Count ordinary traffic separately by IP and room. Keep entry attempts, invalid requests and probes across room codes limited by IP.

   A table limit returns HTTP 429 with Retry-After. Slow polling with bounded backoff and jitter, keep the seat and stop backing off when requests succeed.

5. **Stay at the table when opening Settings.** From prediction through reveal, hide Account in both the live table header and Settings. If an Account action still reaches a player mid-turn, ask before leaving and offer “Keep playing”. Make Account available in the lobby and at the final standings.
