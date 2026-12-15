import test from "node:test";
import assert from "node:assert/strict";
import { move, newRoom } from "../game.js";
import { table } from "../public/views.js";
import { awards } from "../public/rules.js";

function game(versions = [2, 2, 2, 2]) {
  const room = newRoom("BIRD", 0);
  let now = 1;
  const play = (id, type = "sync", fields = {}) =>
    move(
      room,
      String(id),
      {
        version: versions[id],
        type,
        turn: room.turn,
        cycle: room.cycle,
        phase: room.phase,
        ...fields,
      },
      now,
    );
  versions.forEach((_, id) =>
    play(id, "join", { name: id === 1 ? "<Kit>" : "Player " + id }),
  );
  play(0, "start");
  return { room, play, later: (ms) => (now += ms) };
}

test("old clients and games keep the original time and scoring, even after refresh", () => {
  const { play, room, later } = game([2, 2, 2, undefined]);
  assert.equal(room.allowRush, false);
  for (const id of [1, 2, 3]) play(id, "pick", { word: 2, version: 2 });
  assert.throws(() => play(0, "speak", { rush: true }));
  // State persisted before the new fields existed.
  delete room.allowRush;
  delete room.seconds;
  assert.throws(() => play(0, "speak", { rush: true }));
  const spoken = play(0, "speak");
  assert.equal(spoken.ends - spoken.now, 8000);
  later(8000);
  play(0);
  assert.equal(play(0, "score", { heard: [2], count: 3 }).result.delta[0], 3);
  const next = play(0, "next");
  assert.equal(next.allowRush, false);
  assert.equal(next.seconds, 8);
});

test("the five second wager pays only for three, stays with the speaker and resets", () => {
  for (const count of [0, 1, 2, 3]) {
    const { play, later } = game();
    for (const id of [1, 2, 3]) play(id, "pick", { word: id });
    assert.throws(() => play(1, "speak", { rush: true }));
    const spoken = play(0, "speak", { rush: true });
    assert.equal(spoken.ends - spoken.now, 5000);
    later(4999);
    assert.equal(play(1).phase, "talk");
    later(1);
    assert.equal(play(0).phase, "judge");
    const result = play(0, "score", {
      heard: [1, 2, 3].slice(0, count),
      count,
    }).result;
    assert.equal(result.delta[0], count === 3 ? 1 : 0);
    assert.equal(
      Object.values(result.delta).reduce((a, b) => a + b),
      count + result.bonus,
    );
    assert.equal(play(0, "next").seconds, 8);
  }
});

test("each phase renders from all real seat projections, including concealed words", () => {
  const { play, later } = game();
  function renderAll() {
    for (const id of [0, 1, 2, 3]) {
      const view = play(id);
      const html = table(view, { heard: new Set(), other: 0 });
      assert.doesNotMatch(html, /<Kit>|undefined|NaN/);
      if (view.phase !== "reveal") assert.equal(view.picks, undefined);
      if (view.phase === "talk" || (view.phase === "judge" && id !== 0))
        assert.equal(view.words, undefined);
      if (["predict", "ready"].includes(view.phase) && id === 0) {
        assert.equal(view.prompt, undefined);
        assert.equal(view.words, undefined);
      }
    }
  }
  renderAll();
  for (const id of [1, 2, 3]) {
    play(id, "pick", { word: id === 3 ? 1 : 0 });
    renderAll();
  }
  play(0, "speak", { rush: true });
  renderAll();
  later(5000);
  renderAll();
  const view = play(0, "score", { heard: [0, 1], count: 3 });
  renderAll();
  assert.deepEqual(
    awards(view).map((x) => x.kind),
    ["split", "steal", "other", "bonus"],
  );
  assert.deepEqual(view.result.delta, { 0: 3, 1: 0, 2: 0, 3: 1 });
  assert.throws(() => play(0, "score", { heard: [], count: 3 }));
});

test("legacy reveal can account for a miss and a word nobody chose", () => {
  const view = {
    lineup: [0, 1, 2, 3],
    picks: { 1: 2, 2: 2, 3: 1 },
    result: { heard: [4], count: 2 },
  };
  assert.deepEqual(
    awards(view).map((x) => x.kind),
    ["safe", "other", "miss", "miss"],
  );
});
