# Playing without a browser

1. **Discover the game.** `/api/health` identifies the service, release commit, semantic version and sign-in availability. Follow its links to the OpenAPI 3.1 description at `/openapi.json` and the playable guide at `/llms.txt`.

2. **Play the full table by JSON.** At `POST /api/table` a guest client can create, join, sync, leave, remove, reset, start, pick, close, speak, skip, score and advance with next. The room key, private views, turn safeguards, scoring and rate limits work the same without a browser Origin or an account.

3. **Keep the account contract accurate.** The guide and schemas cover account, authentication, session, passkey and film routes as well as play. Describe real cookie names, origin checks, request limits, response bodies and errors. Keep private responses out of shared caches.
