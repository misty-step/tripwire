import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { routeRequest } from "../router.js";
import { newRoom, move, RuleError, check } from "../game.js";

const ORIGIN = "https://tripwire.test";

function createRateLimitedSite({ trafficLimit = 100, entryLimit = 60 } = {}) {
  const rooms = new Map();
  const trafficCounts = new Map();
  const entryCounts = new Map();

  const env = {
    TRAFFIC: {
      async limit({ key }) {
        const n = (trafficCounts.get(key) ?? 0) + 1;
        trafficCounts.set(key, n);
        return { success: n <= trafficLimit };
      },
    },
    ENTRIES: {
      async limit({ key }) {
        const n = (entryCounts.get(key) ?? 0) + 1;
        entryCounts.set(key, n);
        return { success: n <= entryLimit };
      },
    },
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

  async function postTable(payload, ip = "203.0.113.42") {
    return routeRequest(
      new Request(ORIGIN + "/api/table", {
        method: "POST",
        headers: {
          origin: ORIGIN,
          "content-type": "application/json",
          "cf-connecting-ip": ip,
        },
        body: JSON.stringify(payload),
      }),
      env,
    );
  }

  return { env, postTable, trafficCounts, entryCounts };
}

test("wrangler.jsonc configures generous house-party TRAFFIC and ENTRIES budgets", () => {
  const cfg = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
  const traffic = cfg.ratelimits.find((r) => r.name === "TRAFFIC");
  const entries = cfg.ratelimits.find((r) => r.name === "ENTRIES");
  assert.ok(traffic.simple.limit >= 2400, "TRAFFIC limit should be >= 2400/60s");
  assert.ok(entries.simple.limit >= 60, "ENTRIES limit should be >= 60/60s");
});

test("two 8-player tables on one shared Wi-Fi NAT IP isolate polling buckets with zero 429s", async () => {
  // Set per-bucket limit to 120 so 16 players x 10 polls = 160 total would
  // have failed under a single shared IP bucket, while 2 room buckets stay at 80 each.
  const { postTable, trafficCounts } = createRateLimitedSite({
    trafficLimit: 120,
    entryLimit: 60,
  });
  const sharedIp = "198.51.100.7";
  const tables = [];

  for (let t = 0; t < 2; t++) {
    const hostKey = crypto.randomUUID();
    const created = await postTable(
      { key: hostKey, type: "create", name: `Host${t}`, version: 2 },
      sharedIp,
    );
    assert.equal(created.status, 200);
    const { room } = await created.json();
    const keys = [hostKey];
    for (let p = 1; p < 8; p++) {
      const k = crypto.randomUUID();
      const joined = await postTable(
        { key: k, type: "join", code: room.code, name: `P${t}_${p}`, version: 2 },
        sharedIp,
      );
      assert.equal(joined.status, 200);
      keys.push(k);
    }
    tables.push({ code: room.code, keys });
  }

  assert.notEqual(tables[0].code, tables[1].code);

  // Run 10 rounds of sync across all 16 players (160 total requests from 1 IP).
  for (let round = 0; round < 10; round++) {
    for (const table of tables) {
      for (const key of table.keys) {
        const res = await postTable(
          { key, type: "sync", code: table.code, version: 2 },
          sharedIp,
        );
        assert.equal(res.status, 200);
      }
    }
  }

  assert.equal(trafficCounts.get(`tripwire:room:${sharedIp}:${tables[0].code}`), 87);
  assert.equal(trafficCounts.get(`tripwire:room:${sharedIp}:${tables[1].code}`), 87);
});

test("rate limit returns Retry-After and bounds unknown-room probing per IP", async () => {
  const { postTable } = createRateLimitedSite({
    trafficLimit: 3,
    entryLimit: 2,
  });
  const ip = "198.51.100.99";

  // Probing distinct unknown room codes still exhausts the IP bucket.
  const codes = ["AAAA", "BBBB", "CCCC", "DDDD"];
  const statuses = [];
  let retryAfter = null;
  for (const code of codes) {
    const res = await postTable(
      { key: crypto.randomUUID(), type: "sync", code, version: 2 },
      ip,
    );
    statuses.push(res.status);
    if (res.status === 429) retryAfter = res.headers.get("retry-after");
  }
  assert.deepEqual(statuses, [409, 409, 409, 429]);
  assert.equal(retryAfter, "3");
});

test("invalid envelopes and rejected actions share the IP limit across rooms", async () => {
  const { env, postTable } = createRateLimitedSite({ trafficLimit: 3 });
  const ip = "203.0.113.42";
  const key = crypto.randomUUID();
  const created = await postTable({ key, type: "create", name: "Ash" });
  const { room } = await created.json();
  const badMethod = await routeRequest(
    new Request(ORIGIN + "/api/table", { headers: { "cf-connecting-ip": ip } }),
    env,
  );
  assert.equal(badMethod.status, 400);
  const rejected = await postTable({ key, code: room.code, type: "unknown" });
  assert.equal(rejected.status, 409);
  const limited = await postTable({ key, code: "!", type: "sync" });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "3");
  const poll = await postTable({ key, code: room.code, type: "sync" });
  assert.equal(poll.status, 200);
});

test("bad join codes count toward the same entry allowance as valid ones", async () => {
  const { postTable } = createRateLimitedSite({ entryLimit: 1 });
  const key = crypto.randomUUID();
  assert.equal((await postTable({ key, type: "join", code: "!" })).status, 400);
  const limited = await postTable({ key, type: "join", code: "ABCD" });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
});
