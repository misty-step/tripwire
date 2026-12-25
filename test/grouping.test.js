import test from "node:test";
import assert from "node:assert/strict";
import { move, newRoom } from "../game.js";
import { deck } from "../deck.js";
import { awards } from "../public/rules.js";
import { judgeOffers, table } from "../public/views.js";
import {
  candidates,
  decision,
  probability,
  reserve,
  suggest,
} from "../matches.js";

function fixture(choices = [0, "sneakers", 1]) {
  const s = newRoom("TEST", 0);
  let now = 1;
  const play = (id, type = "sync", args = {}) =>
    move(
      s,
      String(id),
      {
        type,
        version: 2,
        cycle: s.cycle,
        turn: s.turn,
        phase: s.phase,
        ...args,
      },
      now,
    );
  for (let i = 0; i <= choices.length; i++)
    play(i, "join", { name: "Player " + i });
  play(0, "start");
  s.card = 9;
  assert.equal(deck[9].words[0], "shoes");
  choices.forEach((word, i) => play(i + 1, "pick", { word }));
  play(0, "speak", { rush: true });
  s.suggestions = [[0, 8]];
  return { s, play, expire: () => (now += 5000) };
}
test("a host joins shoes and sneakers after time. One point, two predictors, no speed bonus for two answers", () => {
  const { s, play, expire } = fixture();
  for (let i = 0; i < 4; i++) {
    assert.equal(play(i).suggestions, undefined);
    assert.equal(play(i).words, undefined);
  }
  expire();
  const host = play(0);
  assert.deepEqual(host.suggestions, [[0, 8]]);
  assert.equal(host.picks, undefined);
  assert.equal(play(2).suggestions, undefined);
  const cmd = { groups: [[0, 8]], heard: [0, 1], count: 2 };
  assert.throws(() => play(1, "score", cmd));
  const view = play(0, "score", cmd);
  assert.equal(view.result.bonus, 0);
  assert.deepEqual(view.result.delta, { 0: 1, 1: 0, 2: 0, 3: 1 });
  assert.deepEqual(
    awards(view).map((row) => row.kind),
    ["split", "steal"],
  );
  assert.deepEqual(awards(view)[0].ids, [1, 2]);
  for (let i = 0; i < 4; i++) {
    const v = play(i);
    assert.equal(v.words[0], "shoes / sneakers");
    assert.deepEqual(v.result, view.result);
    assert.match(table(v, {}), /Counted as one/);
    assert.equal(v.suggestions, undefined);
  }
  play(0, "next");
  assert.equal(s.suggestions, undefined);
});
test("a suggestion is advisory. A legacy score can ignore it", () => {
  const { play, expire } = fixture();
  expire();
  play(0);
  const v = play(0, "score", { heard: [0], count: 1 });
  assert.equal(v.result.delta[1], 1);
  assert.deepEqual(
    awards(v).map((a) => a.kind),
    ["steal", "miss", "miss"],
  );
});
test("two manually grouped answers and an off-list answer still pay the earned bonus", () => {
  const { play, expire } = fixture([0, "aaa", "bbb", 1, "ccc", "ddd", "<ee>"]);
  expire();
  play(0);
  const v = play(0, "score", {
    heard: [0, 1],
    count: 3,
    groups: [
      [0, 8, 9],
      [1, 10, 11, 12],
    ],
  });
  assert.equal(v.result.delta[0], 4);
  assert.equal(awards(v).length, 4);
  assert.doesNotMatch(table(v, {}), /<ee>/);
});
test("one typed predictor can steal through a quick pick nobody selected", () => {
  const { play, expire } = fixture(["trainers", 2, 3]);
  expire();
  play(0);
  const v = play(0, "score", { groups: [[0, 8]], heard: [0], count: 1 });
  assert.equal(v.result.delta[1], 1);
});
test("server rejects duplicate IDs, overlapping groups, invalid indices and extra marks", () => {
  const { play, expire } = fixture();
  expire();
  play(0);
  for (const groups of [
    {},
    ["drop"],
    [[0]],
    [[8, 8]],
    [
      [0, 8],
      [1, 8],
    ],
    [[0, 9]],
    [[0, 8.2]],
    [[0, -1]],
    [[0, "8"]],
    [[0, 1]],
  ])
    assert.throws(() => play(0, "score", { heard: [0, 1], count: 2, groups }));
  assert.throws(() =>
    play(0, "score", { heard: [0, 8, 1], count: 3, groups: [[0, 8]] }),
  );
});
test("known wording uses no model. Only extra words are compared, without voters", () => {
  const quick = deck[9].words;
  assert.deepEqual(candidates(quick), { instant: [], pending: [] });
  assert.deepEqual(candidates([...quick, "Sneaker!"]), {
    instant: [[0, 8]],
    pending: [],
  });
  const words = [...quick, "right hand", "left foot"];
  const { pending } = candidates(words);
  assert.ok(pending.every(([a, b]) => b >= 8 && b > a));
  assert.ok(pending.some(([a, b]) => a === 8 && b === 9));
  const input = decision("Pairs", words, pending);
  assert.deepEqual(Object.keys(input.state), ["topic", "options"]);
  assert.equal(input.state.options.I, "right hand");
  assert.equal(Object.keys(input.questions).length, 17);
  for (const value of [null, "1", Infinity, -1, 1.01, true, NaN, {}])
    assert.equal(
      probability({ answers: { AI: { type: "noul", noul: value } } }, [0, 8]),
      null,
    );
});
test("model responses cannot overwrite scores, stale turns, other players or expired tables", async () => {
  const turn = {
    cycle: 1,
    turn: 0,
    ends: Date.now() + 20000,
    phase: "talk",
    suggestions: [],
  };
  let current,
    calls = 0,
    allowed = true,
    writes = 0;
  const env = {
    ROOMS: { getByName: () => ({ reserveComparisons: () => allowed }) },
    AI: {
      run: async () => {
        calls++;
        return {
          answers: {
            AI: { type: "noul", noul: 0.93 },
            BI: { type: "noul", noul: 0.72 },
            CI: { type: "refusal" },
          },
        };
      },
    },
  };
  const db = {
    get: () => current,
    put: (key, v) => {
      writes++;
      current = v;
    },
  };
  const hint = () =>
    suggest(
      env,
      db,
      turn,
      "Pairs",
      [...deck[9].words, "<test>"],
      [
        [0, 8],
        [1, 8],
        [2, 8],
      ],
    );
  for (const newer of [
    null,
    { ...turn, turn: 1 },
    { ...turn, cycle: 2 },
    { ...turn, phase: "reveal" },
    { ...turn, phase: "lobby" },
    { ...turn, phase: "predict" },
    { ...turn, ends: 1 },
    { ...turn, expires: Date.now() - 1 },
  ]) {
    current = newer;
    await hint();
  }
  assert.equal(writes, 0);
  current = { ...structuredClone(turn), host: 3 };
  await hint();
  assert.equal(writes, 1);
  assert.deepEqual(current.suggestions, [[0, 8]]);
  assert.equal(current.host, 3);
  allowed = false;
  const n = calls;
  await hint();
  assert.equal(calls, n);
  allowed = true;
  env.AI.run = async () => {
    throw Error("offline");
  };
  await hint();
  assert.equal(writes, 1);
});
test("suggestion budget counters reset monthly and store no submitted words", () => {
  const saved = new Map();
  const db = { get: (k) => saved.get(k), put: (k, v) => saved.set(k, v) };
  assert.equal(reserve(db, 0, 33), false);
  for (let i = 0; i < 250; i++) assert.ok(reserve(db, 0, 32));
  assert.equal(reserve(db, 0, 1), false);
  assert.ok(reserve(db, 32 * 86400000, 8));
  assert.deepEqual(saved.get("usage"), { month: "1970-02", used: 8 });
});

test("late AI synonym resolution after 5s Rush clock expires merges cleanly into judging without duplicates", async () => {
  const ended = Date.now() - 1200;
  const turn = {
    cycle: 1,
    turn: 0,
    ends: ended,
    expires: Date.now() + 60000,
    phase: "talk",
    suggestions: [[0, 8]],
  };
  let current = {
    ...structuredClone(turn),
    phase: "judge",
    host: 2,
    suggestions: [[0, 8]],
  };
  let writes = 0;
  const env = {
    ROOMS: { getByName: () => ({ reserveComparisons: () => true }) },
    AI: {
      run: async () => ({
        answers: {
          AI: { type: "noul", noul: 0.94 },
          BJ: { type: "noul", noul: 0.91 },
          CJ: { type: "noul", noul: 0.52 },
        },
      }),
    },
  };
  const db = {
    get: () => current,
    put: (_key, v) => {
      writes++;
      current = v;
    },
  };
  await suggest(
    env,
    db,
    turn,
    "Pairs",
    [...deck[9].words, "sneakers", "high tops"],
    [
      [0, 8],
      [1, 9],
      [2, 9],
    ],
  );
  assert.equal(writes, 1);
  assert.deepEqual(current.suggestions, [
    [0, 8],
    [1, 9],
  ]);
  assert.equal(current.host, 2);
  // Rendering offers reflects the late suggestion and hides already-grouped pairs.
  const view = {
    words: [...deck[9].words, "sneakers", "high tops"],
    suggestions: current.suggestions,
  };
  const html = judgeOffers(view, { groups: [[0, 8]] });
  assert.match(html, /high tops/);
  assert.doesNotMatch(html, /sneakers/);

  // Once the host scores into reveal, another late response cannot write.
  current = { ...structuredClone(current), phase: "reveal" };
  await suggest(
    env,
    db,
    turn,
    "Pairs",
    [...deck[9].words, "sneakers", "high tops"],
    [[1, 9]],
  );
  assert.equal(writes, 1);
});
