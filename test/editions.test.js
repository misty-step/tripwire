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
  assert.equal(gameURL(parseLook("wire"), "room=TEST"), "/?room=TEST");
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
    assert.equal(code(parseLook(value)), "wire");
  assert.equal(
    code(parseLook("cat.<img>.wire..bad.cat.unused")),
    "cat.cat.wire",
  );
});
