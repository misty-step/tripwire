import { DurableObject } from "cloudflare:workers";
import { newRoom, move, RuleError, check } from "./game.js";
import { ballot } from "./public/rules.js";
import { deck } from "./deck.js";
import { candidates, reserve, suggest } from "./matches.js";
import { routeRequest } from "./router.js";

// Durable Object turn hot-path stays completely free of D1 or account lookups.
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
  fetch(request, env) {
    return routeRequest(request, env);
  },
};
