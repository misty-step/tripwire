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

test("listeners keep Check my pick during talk without exposing words or other seats", () => {
  const { play } = game();
  const quickWord = play(1).words[0];
  play(1, "pick", { word: 0 });
  play(2, "pick", { word: "My <Secret> Pick" });
  // Host closes picks early before player 3 locks in.
  play(0, "close");
  const speakerTalk = play(0, "speak", { rush: true });
  assert.equal(speakerTalk.pickWord, undefined);
  assert.equal(speakerTalk.words, undefined);
  assert.doesNotMatch(table(speakerTalk, {}), /Check my pick/);

  const listenerQuick = play(1);
  assert.equal(listenerQuick.words, undefined);
  assert.equal(listenerQuick.pickWord, quickWord);
  const quickHtml = table(listenerQuick, {});
  assert.match(quickHtml, /Check my pick/);
  assert.match(quickHtml, new RegExp(quickWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const listenerWriteIn = play(2);
  assert.equal(listenerWriteIn.words, undefined);
  assert.equal(listenerWriteIn.pickWord, "My <Secret> Pick");
  const writeInHtml = table(listenerWriteIn, {});
  assert.match(writeInHtml, /Check my pick/);
  assert.match(writeInHtml, /My &lt;Secret&gt; Pick/);
  assert.doesNotMatch(writeInHtml, /<Secret>/);

  const missedListener = play(3);
  assert.equal(missedListener.pickWord, undefined);
  assert.doesNotMatch(table(missedListener, {}), /Check my pick/);

  // Practice-mode listener during talk also keeps Check my pick.
  const practiceHtml = table(
    {
      ...listenerQuick,
      practice: true,
      pickWord: undefined,
      words: ["plane", "bee", "bat", "bird", "kite", "balloon", "rocket", "fly"],
      pick: 3,
      script: ["bird", "plane", "butterfly"],
    },
    {},
  );
  assert.match(practiceHtml, /Check my pick/);
  assert.match(practiceHtml, /bird/);
});

test("a pending or unconfirmed pick stays covered until the player reviews it", () => {
  const { play } = game();
  const listener = play(1);
  const text = "private prediction";
  const draft = { text, pick: text };
  const sending = table(listener, { ...draft, cover: "sending" });
  assert.match(sending, /Sealing your pick/);
  assert.doesNotMatch(sending, /private prediction|write-in|reviewPick|sealed\./);
  const failed = table(listener, { ...draft, cover: "unconfirmed" });
  assert.match(failed, /reviewPick/);
  assert.doesNotMatch(failed, /private prediction|write-in|sealed\./);
  assert.match(table(listener, draft), /value="private prediction"/);
  const accepted = play(1, "pick", { word: text });
  assert.match(table(accepted, { ...draft, cover: "sending" }), /sealed\./);
});

test("a returning watcher sees the reveal, including sealed picks on a skipped turn", () => {
  const { play, room, later } = game();
  play(0, "reset");
  play(4, "join", { name: "Watcher" });
  later(31000);
  for (const id of [0, 1, 2, 3]) play(id);
  play(0, "start");
  assert.deepEqual(room.lineup, [0, 1, 2, 3]);
  play(1, "pick", { word: "Purple balloon" });
  assert.doesNotMatch(table(play(4), {}), /Purple balloon/);
  play(0, "skip");
  for (const id of [0, 1, 4]) {
    const html = table(play(id), {});
    assert.match(html, /No points awarded/);
    assert.match(html, /Purple balloon/);
    assert.doesNotMatch(html, /Not said|Stolen/);
  }
  play(0, "next");
  play(2, "pick", { word: 0 });
  play(0, "close");
  play(1, "speak");
  later(8000);
  assert.equal(play(0).phase, "judge");
  play(0, "score", { count: 1, heard: [0] });
  const html = table(play(4), {});
  assert.match(html, /Stolen/);
  assert.match(html, /Standings/);
  assert.doesNotMatch(html, /data-act="next"/);
});
