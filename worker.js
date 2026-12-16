import { DurableObject } from "cloudflare:workers";
import { parseRoomCode, roomCodeFromBytes } from "./vendor/parlor/core.ts";
import { newRoom, move, RuleError, check } from "./game.js";
import { ballot } from "./public/rules.js";
import { deck } from "./deck.js";
import { candidates, reserve, suggest } from "./matches.js";
import { serveFilm } from "./media.js";

async function readCommand(body) {
  if (!body) return null;
  const reader = body.getReader();
  // A returning phone can include 1,024 numeric topic IDs on entry.
  const bytes = new Uint8Array(6144);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, size);
      size += value.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
  } catch {
    return null;
  }
}

const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export class Table extends DurableObject {
  reserveComparisons(n) {
    return reserve(this.ctx.storage.kv, Date.now(), n);
  }
  async alarm() {
    const s = this.ctx.storage.kv.get("table");
    if (s && s.expires > Date.now()) await this.ctx.storage.setAlarm(s.expires);
    else await this.ctx.storage.deleteAll();
  }
  async play(code, token, cmd) {
    const db = this.ctx.storage,
      now = Date.now();
    let s = db.kv.get("table");
    if (s?.expires <= now) s = null;
    if (cmd.type === "create" && s) return { collision: true };
    try {
      if (
        cmd.type !== "create" &&
        cmd.type !== "join" &&
        !s?.members.some((member) => member.playerId === token)
      ) {
        return { error: "Join this room again." };
      }
      if (!s) {
        check(cmd.type === "create", "No open table with that code.");
        s = newRoom(code, now);
      }
      const result = move(s, token, cmd, now);
      if (
        cmd.type === "speak" &&
        Object.values(s.picks).some((word) => typeof word === "string")
      ) {
        const card = deck[s.card];
        const { words } = ballot(card.words, s.picks);
        if (words.length > 8) {
          const { instant, pending } = candidates(words);
          s.suggestions = instant;
          this.ctx.waitUntil(
            suggest(this.env, db.kv, s, card.prompt, words, pending),
          );
        }
      }
      if (s.members.length === 0) db.kv.delete("table");
      else {
        db.kv.put("table", s);
        if (cmd.type === "create") await db.setAlarm(s.expires);
      }
      return { room: result };
    } catch (e) {
      if (e instanceof RuleError) return { error: e.message };
      throw e;
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (
      (url.pathname === "/film/tall.mp4" || url.pathname === "/film/wide.mp4") &&
      (request.method === "GET" || request.method === "HEAD")
    )
      return serveFilm(request, env.ASSETS);
    if (url.pathname === "/api/health")
      return reply({
        service: "tripwire",
        status: "ok",
        environment: env.RELEASE ? "production" : "local",
        release: env.RELEASE || "dev",
      });
    if (url.pathname !== "/api/table")
      return new Response("Not found", { status: 404 });
    if (
      request.method !== "POST" ||
      request.headers.get("origin") !== url.origin ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return reply({ error: "Invalid request." }, 400);
    const keyForLimit =
      "tripwire:" + (request.headers.get("CF-Connecting-IP") || "local");
    const rate = await env.TRAFFIC.limit({ key: keyForLimit });
    if (!rate.success)
      return reply({ error: "Too many requests. Please wait." }, 429);
    const cmd = await readCommand(request.body);
    if (
      !cmd ||
      typeof cmd.key !== "string" ||
      !/^[a-f0-9-]{36}$/.test(cmd.key) ||
      typeof cmd.type !== "string"
    )
      return reply({ error: "Start a new session." }, 400);
    if (["create", "join"].includes(cmd.type)) {
      const limit = await env.ENTRIES.limit({
        key: keyForLimit,
      });
      if (!limit.success)
        return reply({ error: "Too many tries. Wait one minute." }, 429);
    }
    const key = cmd.key;
    delete cmd.key;
    for (let i = 0; i < 5; i++) {
      const code =
        cmd.type === "create"
          ? roomCodeFromBytes(crypto.getRandomValues(new Uint8Array(4)))
          : parseRoomCode(cmd.code);
      if (!code.ok)
        return reply({ error: "Check the four-character room code." }, 400);
      const table = env.ROOMS.getByName(code.value);
      const result = await table.play(code.value, key, cmd);
      if (!result.collision) return reply(result, result.error ? 409 : 200);
    }
    return reply({ error: "Could not deal a code. Try again." }, 503);
  },
};
