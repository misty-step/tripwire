import test from "node:test";
import assert from "node:assert/strict";
import { move, newRoom, score } from "../game.js";
import { deck } from "../deck.js";
function fixture(n = 4) {
  const s = newRoom("PLAY", 0);
  let now = 1;
  const play = (id, type = "sync", fields = {}) =>
    move(
      s,
      String(id),
      { type, turn: s.turn, phase: s.phase, cycle: s.cycle, ...fields },
      now,
    );
  for (let i = 0; i < n; i++) play(i, "join", { name: "Test " + i });
  return { s, play, later: (ms) => (now += ms) };
}
test("deck has eight distinct picks per prompt", () => {
  assert.equal(new Set(deck.map((c) => c.prompt)).size, deck.length);
  for (const { words } of deck) assert.equal(new Set(words).size, 8);
});
test("identities, room bounds, host authority and transfer", () => {
  const { play, later } = fixture(3);
  assert.throws(() => play(7, "join", { name: "test 2" }));
  assert.throws(() => play(0, "start"));
  play(3, "join", { name: "Four" });
  assert.equal(play(3, "join").people.length, 4);
  assert.throws(() => play(3, "start"));
  later(31000);
  assert.equal(play(3).host, 3);
  const full = fixture(8);
  assert.throws(() => full.play(8, "join", { name: "Nine" }));
});
test("four full turns and a new cycle. Private words, timer, turn and score enforced", () => {
  const { play, later } = fixture();
  play(0, "start");
  assert.throws(() => play(9, "join", { name: "Late" }));
  for (let i = 0; i < 4; i++) {
    assert.equal(play(i).prompt, undefined);
    assert.throws(() => play(i, "pick", { word: 3 }));
    const ids = [0, 1, 2, 3].filter((n) => n !== i);
    for (const [j, id] of ids.entries()) {
      const v = play(id, "pick", { word: j === 2 ? 3 : 2 });
      assert.equal(v.picks, undefined);
      assert.throws(() => play(id, "pick", { word: 1 }));
    }
    assert.equal(play(i).words, undefined);
    assert.throws(() => play(ids[0], "speak"));
    assert.ok(play(i, "speak").prompt);
    later(7999);
    assert.equal(play(0).phase, "talk");
    assert.throws(() => play(0, "score", { count: 1, heard: [] }));
    later(1);
    assert.equal(play(0).phase, "judge");
    assert.throws(() => play(2, "score", { count: 3, heard: [] }));
    assert.throws(() => play(0, "score", { count: 1, heard: [2, 3] }));
    const v = play(0, "score", { count: 3, heard: [2, 3] });
    assert.equal(v.result.delta[i], 2);
    assert.equal(v.result.delta[ids[2]], 1);
    play(0, "next");
    assert.throws(() => play(0, "next", { turn: i, phase: "reveal" }));
  }
  assert.equal(play(0).phase, "final");
  for (let i = 1; i < 4; i++) play(i);
  assert.equal(play(0, "start").cycle, 2);
  assert.equal(play(0).people[0].score, 0);
});
test("conserves points across all subsets of up to three of eight words and three predictions", () => {
  for (let i = 0; i < 512; i++)
    for (let n = 0; n < 256; n++) {
      const heard = Array.from({ length: 8 }, (_, w) => w).filter(
        (w) => n & (1 << w),
      );
      if (heard.length > 3) continue;
      const { delta } = score(
        [0, 1, 2, 3],
        0,
        { 1: i & 7, 2: (i >> 3) & 7, 3: i >> 6 },
        heard,
        3,
      );
      assert.equal(
        Object.values(delta).reduce((a, b) => a + b),
        3,
      );
      assert.ok(delta[0] >= 0);
    }
});

test("returning watcher cannot inherit host during play", () => {
  const {play, later} = fixture(5);
  later(31000);
  for (const id of [0,2,3,4]) play(id);
  assert.deepEqual(play(0,"start").lineup,[0,2,3,4]);
  later(31000);
  play(1);
  assert.equal(play(2).host,2);
  assert.throws(()=>play(1,"skip"));
  assert.equal(play(2,"skip").phase,"reveal");
  assert.equal(play(2,"reset").phase,"lobby");
  play(2,"remove",{seat:1});
  assert.throws(()=>play(1));
  assert.equal(play(1,"join",{name:"Again"}).me,1);
  assert.equal(play(1,"leave"),null);
});
