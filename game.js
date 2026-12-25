import {
  allocateSeat,
  normalizeDisplayName,
  selectMatchParticipants,
  selectNextHost,
  isHostStale,
} from "./vendor/parlor/core.ts";
import { ballot, cleanPick, combine, settle } from "./public/rules.js";
import { deck } from "./deck.js";

export class RuleError extends Error {}
export function check(value, message = "That turn has changed. Try again.") {
  if (!value) throw new RuleError(message);
}
const policy = { heartbeatMs: 30000, hostStaleMs: 30000 };
const active = (m, now) => !isHostStale(m, now, policy);
export const lifetime = 4 * 3600000;
export function newRoom(code, now) {
  return {
    code,
    expires: now + lifetime,
    members: [],
    host: 0,
    phase: "lobby",
    cycle: 0,
    turn: 0,
    unused: [],
    lineup: [],
  };
}
// Histories run newest first. Weave them at equal depth so a change of
// host doesn't make any one phone the authority on what the group has seen.
function remember(s, participants) {
  const lists = [s.recent ?? []];
  for (const player of participants) {
    if (player.recent) lists.push(player.recent);
    delete player.recent;
  }
  const seen = new Set();
  const longest = Math.max(...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++)
    for (const list of lists) if (i < list.length) seen.add(list[i]);
  s.recent = [...seen];
}
function deal(s) {
  // Preserve a legacy table's undealt cards, adding just the new entries.
  const from = s.unused.length ? (s.deckSize ?? 64) : 0;
  for (let i = from; i < deck.length; i++) s.unused.push(i);
  s.deckSize = deck.length;
  const seen = new Set(s.recent);
  let pool = s.unused.filter((id) => !seen.has(id));
  if (!pool.length) {
    const available = new Set(s.unused);
    pool = s.recent
      .filter((id) => available.has(id))
      .slice(-Math.ceil(deck.length / 8));
  }
  // Prefer a change of subject. Never trade an unseen topic for variety.
  const previous = new Set(
    (s.recent ?? []).slice(0, 3).map((id) => deck[id].family),
  );
  const varied = pool.filter((id) => !previous.has(deck[id].family));
  if (varied.length) pool = varied;
  const random = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  s.card = pool[Math.floor(random * pool.length)];
  s.unused.splice(s.unused.indexOf(s.card), 1);
  s.recent = [s.card, ...(s.recent ?? []).filter((id) => id !== s.card)];
  s.seconds = 8;
  s.phase = "predict";
  s.picks = {};
  delete s.suggestions;
  s.result = null;
  s.ends = 0;
}
function checkGroups(groups, size, heard) {
  const error = "Check which words count together.";
  check(
    Array.isArray(groups) && groups.length <= size / 2 && Array.isArray(heard),
    error,
  );
  const seen = new Set();
  for (const group of groups) {
    check(Array.isArray(group) && group.length >= 2, error);
    for (const i of group) {
      check(Number.isInteger(i) && i >= 0 && i < size && !seen.has(i), error);
      seen.add(i);
      // A client cannot report both halves as two answers or get a bonus for them.
      check(i === group[0] || !heard.includes(i), error);
    }
  }
}
export function score(
  lineup,
  speaker,
  picks,
  heard,
  count,
  seconds = 8,
  size = 8,
) {
  check(
    Number.isInteger(count) &&
      count >= 0 &&
      count <= 3 &&
      Array.isArray(heard) &&
      heard.length <= count &&
      heard.every((w) => Number.isInteger(w) && w >= 0 && w < size) &&
      new Set(heard).size === heard.length,
    "Check which answers you heard.",
  );
  return settle(lineup, speaker, picks, heard, count, seconds);
}
export function move(s, token, cmd, now) {
  check(now < s.expires, "This table has closed. Start a new one.");
  let actor = s.members.find((m) => m.playerId === token);
  if (!actor && ["create", "join"].includes(cmd.type)) {
    check(
      s.phase === "lobby",
      "A game is in progress. Join when the host returns to the lobby.",
    );
    const clean = normalizeDisplayName(cmd.name);
    check(
      clean.ok && !/[\p{Cc}\p{Cf}]/u.test(clean.value),
      "Enter a name between 1 and 24 characters.",
    );
    check(
      !s.members.some(
        (m) => m.name.toLowerCase() === clean.value.toLowerCase(),
      ),
      "Someone has that name. Pick another.",
    );
    const seat = allocateSeat(s.members.map((m) => m.seatIndex));
    check(s.members.length < 8 && seat.ok, "This table is full.");
    actor = {
      playerId: token,
      seatIndex: seat.value,
      name: clean.value,
      joinedAt: now,
      eligibleFromCycle: 1,
      score: 0,
    };
    if (
      Array.isArray(cmd.recent) &&
      cmd.recent.length <= deck.length &&
      cmd.recent.every(
        (id) => Number.isInteger(id) && id >= 0 && id < deck.length,
      )
    )
      actor.recent = cmd.recent;
    s.members.push(actor);
  }
  check(actor, "Join this room again.");
  actor.lastSeenAt = now;
  // Capability is negotiated once per deal around the table. A refresh or
  // rolling deploy cannot change the terms of a game already in progress.
  actor.canRush = cmd.version === 2;
  const me = actor.seatIndex;
  if (!s.members.some((m) => m.seatIndex === s.host && active(m, now))) {
    const eligible =
      s.lineup.length && s.phase !== "final"
        ? s.members.filter((m) => s.lineup.includes(m.seatIndex))
        : s.members;
    const next = selectNextHost({ members: eligible, now, policy });
    if (next.ok) s.host = next.value.seatIndex;
  }
  if (s.phase === "talk" && now >= s.ends) s.phase = "judge";
  const host = () => check(s.host === me, "Only the host can do that.");
  if (!["create", "join", "sync"].includes(cmd.type))
    check(
      cmd.cycle === s.cycle && cmd.turn === s.turn && cmd.phase === s.phase,
    );
  const speaker = s.lineup[s.turn];
  switch (cmd.type) {
    case "create":
    case "join":
    case "sync":
      break;
    case "leave":
      check(s.phase === "lobby");
      s.members = s.members.filter((m) => m !== actor);
      if (me === s.host)
        s.host = s.members.find((m) => active(m, now))?.seatIndex ?? -1;
      return null;
    case "remove":
      host();
      check(s.phase === "lobby" && cmd.seat !== me);
      s.members = s.members.filter((m) => m.seatIndex !== cmd.seat);
      break;
    case "reset":
      host();
      s.phase = "lobby";
      s.lineup = [];
      s.turn = 0;
      s.picks = {};
      delete s.suggestions;
      s.ends = 0;
      s.result = null;
      for (const m of s.members) m.score = 0;
      break;
    case "start": {
      host();
      check(["lobby", "final"].includes(s.phase));
      const lineup = selectMatchParticipants({
        cycle: s.cycle + 1,
        members: s.members,
        now,
        minPlayers: 4,
        maxPlayers: 8,
        policy,
      });
      check(lineup.ok, "Gather at least four connected players.");
      s.allowRush = lineup.value.every((m) => m.canRush);
      s.lineup = lineup.value.map((m) => m.seatIndex);
      remember(s, lineup.value);
      for (const m of s.members) m.score = 0;
      s.cycle++;
      s.turn = 0;
      deal(s);
      break;
    }
    case "pick": {
      check(
        s.phase === "predict" &&
          s.lineup.includes(me) &&
          me !== speaker &&
          s.picks[me] === undefined,
      );
      const word =
        typeof cmd.word === "string" ? cleanPick(cmd.word) : cmd.word;
      check(
        typeof word === "string"
          ? word
          : Number.isInteger(word) && word >= 0 && word < 8,
        "Choose a suggestion or write a short answer with letters or numbers.",
      );
      s.picks[me] = word;
      if (Object.keys(s.picks).length === s.lineup.length - 1)
        s.phase = "ready";
      break;
    }
    case "close":
      host();
      check(s.phase === "predict" && Object.keys(s.picks).length > 0);
      s.phase = "ready";
      break;
    case "speak":
      check(s.phase === "ready" && me === speaker);
      check(!cmd.rush || s.allowRush, "This game uses the eight-second clock.");
      s.seconds = cmd.rush ? 5 : 8;
      s.phase = "talk";
      s.ends = now + s.seconds * 1000;
      break;
    case "skip":
      host();
      check(["predict", "ready"].includes(s.phase));
      s.result = { ...score(s.lineup, speaker, s.picks, [], 0), skipped: true };
      s.phase = "reveal";
      break;
    case "score": {
      host();
      check(s.phase === "judge");
      const menu = ballot(deck[s.card].words, s.picks);
      const groups = cmd.groups ?? [];
      checkGroups(groups, menu.words.length, cmd.heard);
      const { words, picks } = combine(menu, groups);
      s.result = score(
        s.lineup,
        speaker,
        picks,
        cmd.heard,
        cmd.count,
        s.seconds,
        words.length,
      );
      if (groups.length) s.result.groups = groups;
      for (const m of s.members) m.score += s.result.delta[m.seatIndex] ?? 0;
      s.phase = "reveal";
      break;
    }
    case "next":
      host();
      check(s.phase === "reveal");
      if (s.turn + 1 === s.lineup.length) s.phase = "final";
      else {
        s.turn++;
        deal(s);
      }
      break;
    default:
      check(false, "Unknown action.");
  }
  return view(s, me, now);
}
function view(s, me, now) {
  const speaker = s.lineup[s.turn],
    open = ["talk", "judge", "reveal"].includes(s.phase);
  const guessing =
    ["predict", "ready"].includes(s.phase) &&
    s.lineup.includes(me) &&
    me !== speaker;
  const full = s.phase === "reveal" || (s.phase === "judge" && s.host === me);
  const mine = s.picks?.[me];
  // Resolve only my own answer until judging. Even the spelling or index of
  // another player's matching write-in could otherwise give a collision away.
  const raw =
    full || guessing
      ? ballot(
          deck[s.card].words,
          full ? s.picks : mine === undefined ? {} : { [me]: mine },
        )
      : undefined;
  const menu = s.phase === "reveal" ? combine(raw, s.result.groups) : raw;
  return {
    me,
    now,
    expires: s.expires,
    code: s.code,
    host: s.host,
    cycle: s.cycle,
    turn: s.turn,
    phase: s.phase,
    lineup: s.lineup,
    people: s.members.map((m) => ({
      id: m.seatIndex,
      name: m.name,
      score: m.score,
      here: active(m, now),
      locked: s.picks?.[m.seatIndex] !== undefined,
    })),
    prompt: open || guessing ? deck[s.card].prompt : undefined,
    topicId: open || guessing ? s.card : undefined,
    words: menu?.words,
    ...(s.phase === "judge" && s.host === me && s.suggestions?.length
      ? { suggestions: s.suggestions }
      : {}),
    pick: menu?.picks[me],
    ...(s.phase === "talk" &&
    s.lineup.includes(me) &&
    me !== speaker &&
    mine !== undefined
      ? { pickWord: typeof mine === "number" ? deck[s.card].words[mine] : mine }
      : {}),
    ends: s.ends,
    seconds: s.seconds ?? 8,
    allowRush: !!s.allowRush,
    ...(s.phase === "reveal" ? { picks: menu.picks, result: s.result } : {}),
  };
}
