import test from "node:test";
import assert from "node:assert/strict";
import { move, newRoom } from "../game.js";
import { ballot, cleanPick, plural, sameAnswer } from "../public/rules.js";
import { table } from "../public/views.js";
import { deck } from "../deck.js";

function fixture(histories = [[], [], [], []]) {
  const s = newRoom("TEST", 0);
  let now = 1;
  const play = (id, type = "sync", fields = {}) =>
    move(
      s,
      String(id),
      {
        version: 2,
        type,
        phase: s.phase,
        turn: s.turn,
        cycle: s.cycle,
        ...fields,
      },
      now,
    );
  histories.forEach((recent, id) =>
    play(id, id ? "join" : "create", { name: "Friend " + id, recent }),
  );
  play(0, "start");
  return { s, play, later: (n) => (now += n) };
}
test("a private write-in stays private through locks, restore and the speaker clock", () => {
  const { play, later } = fixture();
  const input = "  My    cousin <Lee>! ";
  for (const word of [
    "",
    " ",
    "!!!",
    {},
    [],
    8,
    null,
    "hello\u202e",
    "new\nline",
    "a".repeat(37),
  ]) {
    assert.throws(() => play(1, "pick", { word }));
  }
  assert.throws(() => play(0, "pick", { word: input }));
  const a = play(1, "pick", { word: input });
  assert.equal(a.words[a.pick], "My cousin <Lee>!");
  assert.doesNotMatch(table(a, {}), /<Lee>/);
  assert.throws(() => play(1, "pick", { word: "oops" }));
  assert.equal(play(2).words.length, 8);
  assert.equal(play(0).topicId, undefined);
  const b = play(2, "pick", { word: "my cousin lee" });
  assert.equal(b.words[b.pick], "my cousin lee");
  const c = play(3, "pick", { word: "Brad's ferret" });
  assert.equal(c.pick, 8);
  assert.equal(c.words.length, 9);
  assert.equal(play(1).words[8], "My cousin <Lee>!");
  assert.equal(play(0).words, undefined);
  assert.equal(play(0).topicId, undefined);
  const speech = play(0, "speak", { rush: true });
  assert.equal(speech.words, undefined);
  assert.ok(Number.isInteger(speech.topicId));
  assert.doesNotMatch(JSON.stringify(speech), /cousin|ferret|recent|unused/);
  later(5000);
  const judge = play(0);
  assert.equal(judge.words.length, 10);
  assert.equal(judge.picks, undefined);
  assert.equal(play(2).words, undefined);
  assert.throws(() => play(0, "score", { heard: [10], count: 1 }));
  assert.throws(() => play(0, "score", { heard: [8, 8], count: 2 }));
  assert.throws(() => play(2, "score", { heard: [8], count: 1 }));
  const reveal = play(0, "score", { heard: [8, 9], count: 3 });
  assert.deepEqual(reveal.result.delta, { 0: 3, 1: 0, 2: 0, 3: 1 });
  assert.equal(reveal.picks[1], reveal.picks[2]);
  assert.equal(reveal.words[reveal.picks[3]], "Brad's ferret");
  assert.deepEqual(reveal.picks, play(3).picks);
  assert.doesNotMatch(table(reveal, {}), /<Lee>/);
  assert.doesNotMatch(JSON.stringify(play(0, "next")), /cousin|ferret/);
});
test("write-ins collide with suggestions and common plurals without partial matching", () => {
  assert.equal(cleanPick("  ＰＥＡＲ "), "PEAR");
  for (const [a, b] of [
    ["dog", "dogs"],
    ["ice-cream", "Ice Cream!"],
    ["bus", "buses"],
    ["cherry", "CHERRIES"],
    ["Dad’s car", "dad's car"],
  ])
    assert.ok(sameAnswer(a, b));
  assert.ok(!sameAnswer("ice", "ice cream"));
  assert.ok(!sameAnswer("glass", "grass"));
  const { play, later } = fixture();
  const quick = play(1).words[0];
  play(1, "pick", { word: 0 });
  play(2, "pick", { word: quick.toUpperCase() + "!" });
  play(3, "pick", { word: 1 });
  play(0, "speak");
  later(8000);
  assert.equal(play(0).words.length, 8);
  const v = play(0, "score", { heard: [0, 1], count: 2 });
  assert.deepEqual(v.result.delta, { 0: 1, 1: 0, 2: 0, 3: 1 });
});
test("seven different write-ins survive a host handoff and long unbroken text", () => {
  const { play, later } = fixture(Array.from({ length: 8 }, () => []));
  for (let i = 1; i <= 7; i++) play(i, "pick", { word: "a".repeat(35) + i });
  play(0, "speak");
  later(31000);
  const v = play(3);
  assert.equal(v.host, 3);
  assert.equal(v.words.length, 15);
  assert.equal(v.picks, undefined);
  assert.equal(play(0).words, undefined);
  assert.equal(play(3, "score", { heard: [14], count: 1 }).result.delta[7], 1);
});
test("each entry is a distinct, usable prompt with eight different quick picks", () => {
  assert.ok(deck.length >= 1024);
  const prompts = new Set();
  for (const { prompt, words } of deck) {
    const k = prompt.toLowerCase().replace(/[^a-z0-9]/g, "");
    assert.ok(
      k && !prompts.has(k) && prompt.length <= 48 && prompt === prompt.trim(),
      prompt,
    );
    prompts.add(k);
    assert.equal(words.length, 8, prompt);
    assert.equal(ballot([], words).words.length, 8, prompt);
    for (const word of words)
      assert.ok(cleanPick(word) === word && word.length <= 18, word);
  }
});
test("a returning guest carries a full deck across fresh rooms with different hosts", () => {
  const recent = [];
  for (let i = 0; i < deck.length; i += 8) {
    const histories = Array.from({ length: 8 }, () => []);
    histories[1 + ((i / 8) % 7)] = [...recent];
    const { play } = fixture(histories);
    for (let turn = 0; turn < 8; turn++) {
      const v = play(0, "skip");
      assert.ok(!recent.includes(v.topicId), v.prompt);
      assert.equal(v.prompt, deck[v.topicId].prompt);
      recent.unshift(v.topicId);
      play(0, "next");
    }
  }
  assert.equal(new Set(recent).size, deck.length);
  const { play } = fixture([recent, [], [], []]);
  assert.ok(
    recent.slice(-Math.ceil(deck.length / 8)).includes(play(1).topicId),
  );
});
test("histories combine across seats, ignore malformed data and never appear in views", () => {
  const ids = deck.map((_, i) => i);
  const { play } = fixture([
    ids.slice(1, 500),
    ids.slice(500),
    [null],
    { bad: 1 },
  ]);
  const v = play(1);
  assert.equal(v.topicId, 0);
  assert.doesNotMatch(JSON.stringify(v), /recent|unused|deckSize/);
  assert.equal(play(0).topicId, undefined);
  for (let i = 0; i < 4; i++) {
    play(0, "skip");
    play(0, "next");
  }
  play(0, "start");
  assert.notEqual(play(1).topicId, 0);
});
test("legacy games keep old prompt IDs and remaining cards at upgrade", () => {
  const { s, play } = fixture();
  s.card = 12;
  s.unused = [3, 6, 17];
  delete s.deckSize;
  delete s.recent;
  assert.equal(play(1).prompt, "Things that melt");
  play(0, "skip");
  play(0, "next");
  assert.deepEqual(
    [s.card, ...s.unused].filter((id) => id < 64).sort((a, b) => a - b),
    [3, 6, 17],
  );
  assert.equal(s.unused.length, deck.length - 64 + 2);
});
test("fresh cards change subject when the pool allows it", () => {
  const { play } = fixture();
  const recent = [];
  for (let i = 0; i < 4; i++) {
    const card = deck[play(0, "skip").topicId];
    assert.ok(!recent.includes(card.family));
    recent.push(card.family);
    play(0, "next");
  }
});

test("all 24 real deck irregular-plural and spaced-compound pairs collide deterministically", () => {
  const realDeckPairs = [
    ["knives", "knife"],
    ["leaves", "leaf"],
    ["wolves", "wolf"],
    ["scarves", "scarf"],
    ["mice", "mouse"],
    ["teeth", "tooth"],
    ["feet", "foot"],
    ["people", "person"],
    ["geese", "goose"],
    ["mangoes", "mango"],
    ["cacti", "cactus"],
    ["dice", "die"],
    ["shelves", "shelf"],
    ["lives", "life"],
    ["ice cream", "icecream"],
    ["backpack", "back pack"],
    ["toothbrush", "tooth brush"],
    ["sunscreen", "sun screen"],
    ["sunglasses", "sun glasses"],
    ["headphones", "head phones"],
    ["lip balm", "lipbalm"],
    ["popcorn", "pop corn"],
    ["cupcakes", "cup cakes"],
    ["flashlights", "flash light"],
  ];
  assert.equal(realDeckPairs.length, 24);
  for (const [a, b] of realDeckPairs) {
    assert.ok(sameAnswer(a, b), `expected ${a} === ${b}`);
    assert.ok(sameAnswer(b, a), `expected ${b} === ${a}`);
    const forward = ballot([a], { 1: b });
    assert.equal(forward.words.length, 1, `ballot collision failed for ${a} vs ${b}`);
    assert.equal(forward.picks[1], 0);
    const reverse = ballot([b], { 1: a });
    assert.equal(reverse.words.length, 1, `reverse ballot collision failed for ${b} vs ${a}`);
    assert.equal(reverse.picks[1], 0);
  }
  // Additional multi-word irregulars & variant plurals.
  for (const [a, b] of [
    ["tea leaves", "tea leaf"],
    ["elderly people", "elderly person"],
    ["bookshelves", "book shelf"],
    ["doormen", "doorman"],
    ["snowmen", "snowman"],
    ["busses", "bus"],
    ["scarfs", "scarves"],
    ["persons", "people"],
    ["volcanoes", "volcano"],
    ["heroes", "hero"],
    ["children", "child"],
    ["women", "woman"],
    ["loaves", "loaf"],
    ["t-shirt", "tshirt"],
    ["hot dog", "hotdog"],
    ["cell phone", "cellphone"],
  ]) {
    assert.ok(sameAnswer(a, b), `expected ${a} === ${b}`);
    assert.ok(sameAnswer(b, a), `expected ${b} === ${a}`);
  }
  // Guard against false-positive stemming.
  for (const [a, b] of [
    ["live", "life"],
    ["ice", "ice cream"],
    ["glass", "grass"],
    ["ottoman", "ottomen"],
    ["glove", "glof"],
  ]) {
    assert.ok(!sameAnswer(a, b), `unexpected collision: ${a} vs ${b}`);
  }
});

test("compound irregular deck words and closed multi-word irregulars collide cleanly without false positives", () => {
  for (const [a, b] of [
    ["superhero", "superheroes"],
    ["super hero", "superheroes"],
    ["super heroes", "superhero"],
    ["super-hero", "superheroes"],
    ["antihero", "antiheroes"],
    ["postman", "postmen"],
    ["post man", "postmen"],
    ["milkman", "milkmen"],
    ["handyman", "handymen"],
    ["firewoman", "firewomen"],
    ["salesperson", "salespeople"],
    ["grandchild", "grandchildren"],
    ["pocketknife", "pocketknives"],
    ["meatloaf", "meatloaves"],
    ["housewife", "housewives"],
    ["headscarf", "headscarves"],
    ["headscarf", "headscarfs"],
    ["alga", "algae"],
    ["diagnosis", "diagnoses"],
    ["formula", "formulae"],
    ["formulas", "formulae"],
    ["hippopotamus", "hippopotami"],
    ["hippopotamuses", "hippopotami"],
    ["aquarium", "aquaria"],
    ["stadium", "stadia"],
    ["octopus", "octopodes"],
    ["datum", "data"],
    ["tea leaves", "tealeaves"],
    ["tea leaves", "tealeaf"],
    ["tea leaf", "tealeaves"],
    ["tealeaf", "tealeaves"],
    ["tea-leaf", "tealeaves"],
    ["new leaves", "newleaves"],
    ["new leaf", "newleaves"],
    ["coriander leaves", "corianderleaves"],
    ["coriander leaf", "corianderleaves"],
    ["sweet potato", "sweetpotatoes"],
    ["sweet potatoes", "sweetpotato"],
    ["sweetpotato", "sweetpotatoes"],
    ["mashed potatoes", "mashedpotato"],
    ["mashed potato", "mashedpotatoes"],
    ["school bus", "schoolbuses"],
    ["school bus", "schoolbusses"],
    ["school buses", "schoolbusses"],
    ["schoolbus", "schoolbusses"],
    ["elderly person", "elderlypeople"],
    ["elderly people", "elderlyperson"],
    ["bare teeth", "baretooth"],
    ["brush teeth", "brushtooth"],
    ["rabbit's foot", "rabbitsfeet"],
    ["rabbitsfoot", "rabbit's feet"],
    // Open-ended closed multi-word irregulars resolved before compacting.
    ["black wolf", "blackwolves"],
    ["black wolves", "blackwolf"],
    ["cherry tomato", "cherrytomatoes"],
    ["city bus", "citybusses"],
    ["green scarf", "greenscarves"],
    ["green scarves", "greenscarfs"],
    ["wild goose", "wildgeese"],
    ["sharp knife", "sharpknives"],
  ]) {
    assert.ok(sameAnswer(a, b), `expected ${a} === ${b}`);
    assert.ok(sameAnswer(b, a), `expected ${b} === ${a}`);
    const forward = ballot([a], { 1: b });
    assert.equal(forward.words.length, 1, `ballot failed for ${a} vs ${b}`);
    assert.equal(forward.picks[1], 0);
    const reverse = ballot([b], { 1: a });
    assert.equal(reverse.words.length, 1, `reverse ballot failed for ${b} vs ${a}`);
    assert.equal(reverse.picks[1], 0);
  }

  // plural() produces irregular forms for aliases & compounds without regressing regular defaults.
  assert.equal(plural("superhero"), "superheroes");
  assert.equal(plural("postman"), "postmen");
  assert.equal(plural("tealeaf"), "tealeaves");
  assert.equal(plural("alga"), "algae");
  assert.equal(plural("diagnosis"), "diagnoses");
  assert.equal(plural("stadium"), "stadiums");
  assert.equal(plural("hippopotamus"), "hippopotamuses");

  // Guard against false-positive suffix collisions and prototype keys.
  for (const [a, b] of [
    ["leave", "leaf"],
    ["people leave", "people leaf"],
    ["olives", "olife"],
    ["box", "boxen"],
    ["fox", "foxen"],
    ["hoodie", "hoodice"],
    ["police", "polouse"],
    ["taxes", "taxis"],
    ["axe", "axis"],
    ["base", "basis"],
    ["ramen", "raman"],
    ["human", "humen"],
    ["constructor", "toString"],
  ]) {
    assert.ok(!sameAnswer(a, b), `unexpected collision: ${a} vs ${b}`);
    assert.ok(!sameAnswer(b, a), `unexpected reverse collision: ${b} vs ${a}`);
  }

  // Real-card turn check: "tea leaves" (card 858) and "superheroes" (card 859)
  // collide with closed/singular write-ins on the authoritative ballot.
  for (const [cardId, quickWord, writeIn] of [
    [858, "tea leaves", "tealeaves"],
    [858, "tea leaves", "tealeaf"],
    [859, "superheroes", "superhero"],
    [859, "superheroes", "super hero"],
  ]) {
    const { s, play, later } = fixture();
    s.card = cardId;
    const expectedIndex = deck[cardId].words.indexOf(quickWord);
    assert.ok(expectedIndex >= 0, `missing ${quickWord} on card ${cardId}`);
    play(1, "pick", { word: expectedIndex });
    play(2, "pick", { word: writeIn });
    play(3, "pick", { word: expectedIndex === 0 ? 1 : 0 });
    play(0, "speak", { rush: false });
    later(8000);
    const judge = play(0);
    assert.equal(judge.phase, "judge");
    assert.equal(judge.words.length, 8, `${writeIn} should collide into ${quickWord}`);
    const reveal = play(0, "score", { heard: [expectedIndex], count: 1 });
    assert.equal(reveal.picks[1], expectedIndex);
    assert.equal(reveal.picks[2], expectedIndex);
    assert.deepEqual(reveal.result.delta, { 0: 1, 1: 0, 2: 0, 3: 0 });
  }
});
