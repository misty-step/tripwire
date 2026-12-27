import test from "node:test";
import assert from "node:assert/strict";
import { routeRequest } from "../router.js";
import { visibleEmail } from "../auth.ts";
import { cleanGame, cleanHandle } from "../accounts.ts";
import { newRoom, move, RuleError, check } from "../game.js";
import { accountView, entry, table } from "../public/views.js";
import { createAccountStore, summarizeCompletedRoom } from "../public/account.js";
import { createTestD1 } from "./d1.js";

const ORIGIN = "https://tripwire.test";

function createTestSite({ withSecret = true, withEmail = true } = {}) {
  const inbox = [];
  let dbQueries = 0;
  const db = createTestD1({
    onQuery: () => {
      dbQueries++;
    },
  });
  const rooms = new Map();
  const env = {
    RELEASE: "test-sha",
    DB: db,
    BETTER_AUTH_SECRET: withSecret
      ? "k7Qm2xV9pL4tR8wZ1nB6cY3hJ5dF0gSaUeXoIrTyWv"
      : undefined,
    EMAIL: withEmail ? { send: async (msg) => inbox.push(msg) } : undefined,
    EMAIL_FROM: withEmail ? "tripwire@forms.mistystep.io" : undefined,
    TRAFFIC: { limit: async () => ({ success: true }) },
    ENTRIES: { limit: async () => ({ success: true }) },
    ROOMS: {
      getByName(code) {
        return {
          async play(roomCode, token, cmd) {
            const now = Date.now();
            let s = rooms.get(roomCode);
            if (s?.expires <= now) s = null;
            if (cmd.type === "create" && s) return { collision: true };
            try {
              if (
                cmd.type !== "create" &&
                cmd.type !== "join" &&
                !s?.members.some((m) => m.playerId === token)
              ) {
                return { error: "Join this room again." };
              }
              if (!s) {
                check(cmd.type === "create", "No open table with that code.");
                s = newRoom(roomCode, now);
              }
              const result = move(s, token, cmd, now);
              if (s.members.length === 0) rooms.delete(roomCode);
              else rooms.set(roomCode, s);
              return { room: result };
            } catch (e) {
              if (e instanceof RuleError) return { error: e.message };
              throw e;
            }
          },
        };
      },
    },
  };

  function browser(id = "a") {
    let cookie = "";
    const ip = "203.0.113." + (10 + id.charCodeAt(0));
    async function send(path, method = "GET", data, extraHeaders = {}) {
      const headers = {
        origin: ORIGIN,
        "cf-connecting-ip": ip,
        ...(cookie ? { cookie } : {}),
        ...(data !== undefined ? { "content-type": "application/json" } : {}),
        ...extraHeaders,
      };
      const res = await routeRequest(
        new Request(ORIGIN + path, {
          method,
          headers,
          body: data !== undefined ? JSON.stringify(data) : undefined,
        }),
        env,
      );
      for (const set of res.headers.getSetCookie()) {
        const [pair] = set.split(";");
        const name = pair.split("=")[0];
        const parts = cookie
          .split("; ")
          .filter((c) => c && !c.startsWith(name + "="));
        if (!/Max-Age=0/i.test(set)) parts.push(pair);
        cookie = parts.join("; ");
      }
      return res;
    }
    const json = async (path, method = "GET", data, extraHeaders) =>
      (await send(path, method, data, extraHeaders)).json();

    async function signIn(email) {
      const asked = await send("/api/auth/sign-in/magic-link", "POST", {
        email,
        callbackURL: "/?account&signed-in",
        errorCallbackURL: "/?account&sign-in-failed",
      });
      assert.equal(asked.status, 200, await asked.clone().text());
      const mail = inbox.at(-1);
      assert.equal(mail.to, email);
      const link = mail.text.match(/https:\/\/\S+/)[0];
      assert.ok(link.startsWith(ORIGIN + "/api/auth/magic-link/verify?token="));
      const res = await send(link.slice(ORIGIN.length));
      return { res, link };
    }

    return { send, json, signIn };
  }

  return {
    env,
    db,
    inbox,
    browser,
    getQueryCount: () => dbQueries,
    resetQueryCount: () => {
      dbQueries = 0;
    },
  };
}

function sampleGame(id, code, finishedAt, myScore = 8) {
  return {
    id,
    code,
    cycle: 1,
    finishedAt,
    seat: 0,
    handle: "Mina",
    score: myScore,
    rank: 1,
    won: true,
    tied: false,
    players: [
      { seat: 0, name: "Mina", score: myScore },
      { seat: 1, name: "Wren", score: 6 },
      { seat: 2, name: "Toby", score: 5 },
      { seat: 3, name: "Kit", score: 3 },
    ],
  };
}

test("instant guest tables work with zero D1 queries on Durable Object turn hot-paths", async (t) => {
  const site = createTestSite();
  t.after(() => site.db.close());
  const p = [0, 1, 2, 3].map((i) => site.browser(String(i)));
  const keys = [0, 1, 2, 3].map(() => crypto.randomUUID());

  site.resetQueryCount();
  const created = await p[0].json("/api/table", "POST", {
    key: keys[0],
    type: "create",
    name: "Mina",
    version: 2,
    recent: [1, 2],
  });
  assert.ok(created.room?.code);
  const code = created.room.code;

  for (let i = 1; i < 4; i++) {
    const joined = await p[i].json("/api/table", "POST", {
      key: keys[i],
      type: "join",
      code,
      name: `Guest ${i}`,
      version: 2,
    });
    assert.equal(joined.room.code, code);
  }

  const started = await p[0].json("/api/table", "POST", {
    key: keys[0],
    type: "start",
    code,
    cycle: 0,
    turn: 0,
    phase: "lobby",
    version: 2,
  });
  assert.equal(started.room.phase, "predict");

  for (let i = 1; i < 4; i++) {
    const picked = await p[i].json("/api/table", "POST", {
      key: keys[i],
      type: "pick",
      code,
      cycle: 1,
      turn: 0,
      phase: "predict",
      word: i,
      version: 2,
    });
    assert.equal(picked.room.pick, i);
  }

  const spoke = await p[0].json("/api/table", "POST", {
    key: keys[0],
    type: "speak",
    code,
    cycle: 1,
    turn: 0,
    phase: "ready",
    version: 2,
  });
  assert.equal(spoke.room.phase, "talk");

  // Critical owner invariant: not a single D1 query touched the turn hot-path.
  assert.equal(site.getQueryCount(), 0);
});

test("guest upgrades via email link, preserves handle and history across devices, and isolates users", async (t) => {
  const site = createTestSite();
  t.after(() => site.db.close());
  const laptop = site.browser("a");

  // Guest status shows optional sign-in is available without gating play.
  const guest = await laptop.json("/api/account");
  assert.equal(guest.user, null);
  assert.deepEqual(guest.signIn, { on: true, email: true });
  assert.equal(
    (await laptop.send("/api/account/sync", "POST", { games: [] })).status,
    401,
  );

  // Guest signs in via one-time email link.
  const { res, link } = await laptop.signIn("mina@example.com");
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), ORIGIN + "/?account&signed-in");

  // The link works only once.
  const replay = await site.browser("z").send(link.slice(ORIGIN.length));
  assert.match(replay.headers.get("location") ?? "", /error=|sign-in-failed/);

  // Upgrade pushes guest display handle, recent completed game, and seen topics.
  const now = Date.now();
  const g1 = sampleGame("PLAY-1797700000000-1", "PLAY", now - 60_000, 9);
  const g2 = sampleGame("K2M7-1797700100000-1", "K2M7", now - 10_000, 4);
  const synced = await laptop.json("/api/account/sync", "POST", {
    handle: "Mina",
    games: [g1, g2, g1], // Duplicate game must deduplicate cleanly.
    recentTopics: [15, 42, 15],
  });
  assert.equal(synced.ok, true);
  assert.equal(synced.adoptedHandle, true);
  assert.equal(synced.addedGames, 2);
  assert.equal(synced.profile.handle, "Mina");
  assert.deepEqual(synced.profile.recentTopics, [15, 42]);
  assert.equal(synced.games.length, 2);
  assert.equal(synced.games[0].id, g2.id); // Newest first.
  assert.equal(synced.games[0].won, false); // Recomputed from standings (4 < 6).
  assert.equal(synced.games[0].rank, 3);
  assert.equal(synced.stats.wins, 1);
  assert.equal(synced.stats.bestScore, 9);

  // Second device signs in and receives Mina's handle, games, and topic history.
  const phone = site.browser("b");
  await phone.signIn("mina@example.com");
  const onPhone = await phone.json("/api/account");
  assert.equal(onPhone.user.email, "mina@example.com");
  assert.equal(onPhone.profile.handle, "Mina");
  assert.deepEqual(onPhone.profile.recentTopics, [15, 42]);
  assert.deepEqual(
    onPhone.games.map((g) => g.id),
    [g2.id, g1.id],
  );

  // Automatic sync on a second device with a different local guest name must NOT overwrite Mina's account handle.
  const resync = await phone.json("/api/account/sync", "POST", {
    handle: "Temporary",
    games: [],
    recentTopics: [99],
  });
  assert.equal(resync.profile.handle, "Mina");
  assert.deepEqual(resync.profile.recentTopics, [99, 15, 42]);

  // Explicit profile edit DOES update the display handle across devices.
  const renamed = await phone.json("/api/account/profile", "PATCH", {
    handle: "Mina K",
  });
  assert.equal(renamed.profile.handle, "Mina K");
  assert.equal((await laptop.json("/api/account")).profile.handle, "Mina K");

  // Invalid handles are rejected.
  assert.equal(
    (await phone.send("/api/account/profile", "PATCH", { handle: "   " }))
      .status,
    400,
  );
  assert.equal(
    (
      await phone.send("/api/account/profile", "PATCH", {
        handle: "x".repeat(25),
      })
    ).status,
    400,
  );

  // Another account sees zero of Mina's games or profile.
  const ben = site.browser("c");
  await ben.signIn("ben@example.com");
  const bensAccount = await ben.json("/api/account");
  assert.equal(bensAccount.profile.handle, "");
  assert.deepEqual(bensAccount.games, []);

  // Signing out on phone clears only phone's session; laptop stays signed in.
  assert.equal((await phone.send("/api/account/sign-out", "POST")).status, 200);
  assert.equal((await phone.json("/api/account")).user, null);
  assert.equal(
    (await laptop.json("/api/account")).user.email,
    "mina@example.com",
  );
});

test("CSRF origin checks, rate limiting, passkey lockout guard, and graceful off-mode hold", async (t) => {
  const site = createTestSite();
  t.after(() => site.db.close());
  const ana = site.browser("a");
  await ana.signIn("ana@example.com");

  // Cross-origin mutations are rejected.
  const evil = await ana.send(
    "/api/account/profile",
    "PATCH",
    { handle: "Evil" },
    { origin: "https://evil.example" },
  );
  assert.equal(evil.status, 400);

  // Passkey lockout protection: insert a passkey-only user directly into D1 and
  // confirm deleting their only passkey returns 409, while cross-user delete returns 404.
  const nowIso = new Date().toISOString();
  await site.db
    .prepare(
      'INSERT INTO "user" ("id","name","email","emailVerified","createdAt","updatedAt") VALUES (?1,?2,?3,0,?4,?4)',
    )
    .bind("pk_user", "", "abc@passkey.invalid", nowIso)
    .run();
  await site.db
    .prepare(
      'INSERT INTO "passkey" ("id","name","publicKey","userId","credentialID","counter","deviceType","backedUp","createdAt") VALUES (?1,?2,?3,?4,?5,0,?6,1,?7)',
    )
    .bind("pk_1", "iPhone", "pub", "pk_user", "cred_1", "multiDevice", nowIso)
    .run();
  // Ana cannot delete pk_user's passkey.
  assert.equal(
    (await ana.send("/api/account/passkeys/pk_1", "DELETE")).status,
    404,
  );
  // Placeholder passkey emails are never exposed.
  assert.equal(visibleEmail("abc@passkey.invalid"), null);
  assert.equal(visibleEmail("ana@example.com"), "ana@example.com");

  // Magic link bulk requests from one IP are rate-limited after 3 tries.
  const spammer = site.browser("s");
  const statuses = [];
  for (let i = 0; i < 5; i++) {
    const r = await spammer.send("/api/auth/sign-in/magic-link", "POST", {
      email: `spam${i}@example.com`,
    });
    statuses.push(r.status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 429, 429]);

  // Without BETTER_AUTH_SECRET, sign-in reports cleanly off and play still works.
  const off = createTestSite({ withSecret: false, withEmail: false });
  t.after(() => off.db.close());
  const health = await off.browser("h").json("/api/health");
  assert.deepEqual(health.signIn, { on: false, email: false });
  assert.equal(
    (await off.browser("h").send("/api/auth/get-session")).status,
    503,
  );
  const offAcc = await off.browser("h").json("/api/account");
  assert.equal(offAcc.user, null);
  assert.deepEqual(offAcc.signIn, { on: false, email: false });
});

test("account views and final-screen upgrade render cleanly without XSS or leaked internals", () => {
  const now = Date.now();
  const room = {
    code: "PLAY",
    cycle: 1,
    expires: now + 3600_000,
    now,
    phase: "final",
    me: 0,
    host: 0,
    turn: 3,
    lineup: [0, 1, 2, 3],
    people: [
      { id: 0, name: "<Mina>", score: 9, here: true, locked: false },
      { id: 1, name: "Wren", score: 7, here: true, locked: false },
      { id: 2, name: "Toby", score: 5, here: true, locked: false },
      { id: 3, name: "Kit", score: 4, here: true, locked: false },
    ],
  };

  const summary = summarizeCompletedRoom(room);
  assert.ok(summary);
  assert.equal(summary.won, true);
  assert.equal(summary.rank, 1);
  assert.equal(cleanGame(summary, now)?.won, true);
  assert.equal(cleanHandle("  Alex  "), "Alex");

  // Guest final screen offers non-blocking upgrade card; practice never does.
  const guestFinal = table(room, {}, undefined, {
    signIn: { on: true, email: true },
    user: null,
  });
  assert.match(guestFinal, /Save my games/);
  assert.doesNotMatch(guestFinal, /<Mina>/);

  const signedInFinal = table(room, {}, undefined, {
    signIn: { on: true, email: true },
    user: { id: "u1", email: "m@example.com", passkeys: [] },
  });
  assert.match(signedInFinal, /Saved to your account/);
  assert.doesNotMatch(signedInFinal, /Save my games/);

  const practiceFinal = table(
    { ...room, practice: true },
    {},
    undefined,
    { signIn: { on: true, email: true }, user: null },
  );
  assert.doesNotMatch(practiceFinal, /Save my games|Saved to your account/);

  // Entry form prefills saved handle safely.
  const entryHtml = entry(false, "", 'Alex "A"');
  assert.match(entryHtml, /value="Alex &quot;A&quot;"/);

  // Account view leads with h1 (no eyebrow), escapes XSS, and avoids internal jargon.
  const guestPage = accountView(
    {
      loaded: true,
      signIn: { on: true, email: true },
      user: null,
      handle: "<Mina>",
      games: [summary],
      stats: { games: 1, wins: 1, ties: 0, bestScore: 9, totalPoints: 9 },
    },
    { recentRoom: "PLAY", passkeysOk: true },
  );
  assert.doesNotMatch(guestPage, /<Mina>|Better Auth|Durable Object|D1|eyebrow/);
  assert.match(guestPage, /Back to room PLAY/);
  assert.match(guestPage, /Email me a sign-in link/);
  assert.match(guestPage, /Sign in with a passkey/);

  const signedInPage = accountView(
    {
      loaded: true,
      signIn: { on: true, email: true },
      user: {
        id: "u1",
        email: "mina@example.com",
        createdAt: now,
        passkeys: [{ id: "k1", name: "iPhone", deviceType: "multiDevice", createdAt: now }],
      },
      handle: "<Mina>",
      games: [summary],
      stats: { games: 1, wins: 1, ties: 0, bestScore: 9, totalPoints: 9 },
    },
    { passkeysOk: true },
  );
  assert.doesNotMatch(signedInPage, /<Mina>|undefined|NaN|Better Auth|eyebrow/);
  assert.match(signedInPage, /Game history/);
  assert.match(signedInPage, /iPhone/);
});

test("both deletion routes preserve a passkey-only player's last key, including simultaneous removals", async (t) => {
  const site = createTestSite();
  t.after(() => site.db.close());
  const phone = site.browser();
  await phone.signIn("robin@example.com");
  const { user } = await phone.json("/api/account");
  // Use the fixture's active session with a passkey-only user record.
  await site.db
    .prepare('UPDATE "user" SET "email" = ?, "emailVerified" = 0 WHERE "id" = ?')
    .bind("robin@passkey.invalid", user.id)
    .run();
  const add = (id) => site.db
    .prepare(`INSERT INTO "passkey"
      ("id", "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp")
      VALUES (?1, 'fixture', ?2, ?1, 0, 'singleDevice', 0)`)
    .bind(id, user.id)
    .run();
  const remove = (id) => phone.send("/api/account/passkeys/" + id, "DELETE");
  const native = (id) => phone.send("/api/auth/passkey/delete-passkey", "POST", { id });
  await add("first");
  for (const route of [remove, native]) {
    const response = await route("first");
    assert.equal(response.status, 409);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  await add("extra");
  assert.deepEqual(await (await native("extra")).json(), { status: true });
  await add("second");
  const pair = await Promise.all([remove("first"), remove("second")]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 409]);
  const account = await phone.json("/api/account");
  assert.equal(account.user.passkeys.length, 1);
  assert.equal(account.user.email, null);
});

test("account deletion cascades to sessions, passkeys, profile and completed games", async (t) => {
  const site = createTestSite();
  t.after(() => site.db.close());
  const phone = site.browser();
  await phone.signIn("test@example.com");
  const { user } = await phone.json("/api/account/sync", "POST", {
    handle: "Mina",
    games: [sampleGame("game123", "PLAY", Date.now())],
    recentTopics: [13],
  });
  await site.db
    .prepare(`INSERT INTO "passkey"
      ("id", "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp")
      VALUES ('fixture', 'fixture', ?, 'fixture', 0, 'singleDevice', 0)`)
    .bind(user.id)
    .run();
  const counts = () => Promise.all(
    ["session", "passkey", "player_profile", "player_game"].map(async (table) =>
      (await site.db.prepare(`SELECT count(*) AS n FROM "${table}" WHERE "userId" = ?`)
        .bind(user.id).first()).n,
    ),
  );
  assert.deepEqual(await counts(), [1, 1, 1, 1]);
  await site.db.prepare('DELETE FROM "user" WHERE "id" = ?').bind(user.id).run();
  assert.deepEqual(await counts(), [0, 0, 0, 0]);
  assert.equal((await phone.json("/api/account")).user, null);
});

test("failed sign-out leaves account visible and allows retry", async (t) => {
  const store = createAccountStore();
  store.state.user = { id: "robin" };
  const send = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Please wait" }, { status: 429 }),
  );
  await assert.rejects(store.signOut, /sign out/);
  assert.equal(store.state.user.id, "robin");
  send.mock.mockImplementation(async () => Response.json({ ok: true }));
  await store.signOut();
  assert.equal(store.state.user, null);
});
