import { cast, table } from "../public/views.js";
import { mouths, names } from "../public/editions/mouths.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  ids,
  parts,
  code,
  parseLook,
  gameURL,
  dial,
  seat,
  palette,
  background,
  illustration,
  wordmark,
  emblem,
} from "../public/print.js";

test("all eight sets have their own cover, emblem, title, scenery, clock and eight seats", () => {
  assert.equal(ids.length, 8);
  const looks = ids.map(parseLook);
  for (const draw of [
    illustration,
    background,
    emblem,
    wordmark,
    palette,
    (s) => dial(8, s),
  ]) {
    const all = looks.map(draw);
    assert.equal(new Set(all).size, ids.length);
    for (const s of all)
      assert.doesNotMatch(s, /NaN|undefined|<script|https?:/i);
  }
  const players = looks.flatMap((s) => ids.map((_, i) => seat(s, i)));
  assert.equal(new Set(players).size, 64);
  assert.doesNotMatch(players.join(""), /undefined|NaN/);
});

test("invitation and practice links preserve mixed parts independently", () => {
  for (const art of ids)
    for (const key of parts)
      for (const alternate of ids) {
        const style = { ...parseLook(art), [key]: alternate };
        const address = new URL(
          gameURL(style, "room=TEST"),
          "https://example.org",
        );
        assert.equal(address.searchParams.get("room"), "TEST");
        assert.deepEqual(parseLook(address.searchParams.get("look")), style);
        assert.deepEqual(parseLook(code(style)), style);
      }
  assert.equal(gameURL(parseLook("blurt"), "room=TEST"), "/?room=TEST");
  assert.equal(
    gameURL(parseLook("cat.wire.cat"), "practice"),
    "/?practice&look=cat.wire",
  );
});

test("only known artwork names can reach style or link markup", () => {
  for (const value of [
    "constructor",
    "__proto__",
    "<svg onload=alert(1)>",
    null,
  ])
    assert.equal(code(parseLook(value)), "blurt");
  assert.equal(
    code(parseLook("cat.<img>.wire..bad.cat.unused")),
    "cat.cat.wire",
  );
});

test("ordinary and old room links use Blurt, while explicit archived designs stay playable", () => {
  assert.equal(code(parseLook()), "blurt");
  assert.equal(gameURL(parseLook(), "practice"), "/?practice");
  assert.equal(
    gameURL(parseLook("wire"), "room=TEST"),
    "/?room=TEST&look=wire",
  );
  assert.equal(gameURL(parseLook("blurt"), "cast"), "/?cast");
});

test("all eight mouth characters match their seats even if the order changes", () => {
  const deck = cast();
  assert.equal(mouths.length, 8);
  assert.equal(new Set(names).size, 8);
  const order = [6, 3, 4, 7, 1, 0, 5, 2];
  const people = order.map((id) => ({
    id,
    name: "Friend " + id,
    here: true,
    locked: true,
    score: id,
  }));
  const s = { phase: "ready", host: 0, me: 6, lineup: order, turn: 0, people };
  const ready = table(s, {});
  const final = table({ ...s, phase: "final" }, {});
  for (const id of order) {
    const character = seat(parseLook(), id);
    assert.ok(deck.includes(character));
    assert.ok(deck.includes(names[id]));
    assert.ok(ready.includes(character));
    assert.ok(final.includes(character));
  }
  assert.ok(ready.includes('<div class="eyebrow">' + seat(parseLook(), 6)));
  assert.ok(
    final.indexOf(seat(parseLook(), 7)) < final.indexOf(seat(parseLook(), 6)),
  );
  assert.doesNotMatch(ready, /data-act="voice"/);
  assert.match(cast(true), /Sound is off/);
});
