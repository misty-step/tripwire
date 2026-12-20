import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  share,
  recentSeat,
  rememberSeat,
  forgetSeat,
} from "../public/mobile.js";

const file = (path) =>
  readFileSync(new URL("../public/" + path, import.meta.url));

test("a saved game opens home and serves correctly sized icons", () => {
  const manifest = JSON.parse(file("manifest.webmanifest"));
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(
    manifest.icons.map((i) => i.sizes),
    ["192x192", "512x512", "512x512"],
  );
  assert.equal(manifest.icons.at(-1).purpose, "maskable");
  for (const { src, sizes } of [
    ...manifest.icons,
    { src: "apple-touch-icon.png", sizes: "180x180" },
    { src: "share.png", sizes: "1200x630" },
  ]) {
    const png = file(src);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), sizes);
    assert.equal(png[25], 2); // Opaque truecolor with system-supplied corners.
  }
  for (const html of [
    "index.html",
    "playground.html",
    "privacy.html",
    "terms.html",
  ]) {
    const page = file(html).toString();
    for (const url of [
      "apple-touch-icon.png",
      "favicon.ico",
      "mark.svg",
      "manifest.webmanifest",
    ])
      assert.ok(page.includes('href="/' + url + '"'));
  }
});

test("a cancelled sheet never falls through to the clipboard", async () => {
  const fallback = [],
    sheets = [],
    payload = { url: "https://tripwire.test/?room=ABCD" };
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const phone = {
    share: async (data) => {
      sheets.push(data);
      throw new DOMException("Dismissed", "AbortError");
    },
    clipboard: { writeText: async (text) => fallback.push(text) },
  };
  Object.defineProperty(globalThis, "navigator", {
    value: phone,
    configurable: true,
  });
  try {
    assert.equal(await share(payload), "cancelled");
    assert.deepEqual(fallback, []);
    assert.equal(await share(payload, true), "copied");
    assert.deepEqual(sheets, [payload]);
    assert.deepEqual(fallback, [payload.url]);
    delete phone.share;
    assert.equal(await share({ ...payload, text: "One point!" }), "copied");
    assert.equal(fallback.at(-1), "One point! " + payload.url);
    delete phone.clipboard;
    assert.equal(await share(payload), "manual");
  } finally {
    Object.defineProperty(globalThis, "navigator", original);
  }
});

test("reopening a seat respects expiry, leaving and another tab's game", () => {
  const values = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      setItem: (k, v) => values.set(k, v),
      getItem: (k) => values.get(k) ?? null,
      removeItem: (k) => values.delete(k),
    },
  });
  try {
    const room = {
      now: 10000,
      expires: 20000,
      code: "ABCD",
      pick: "private",
      key: "secret",
    };
    rememberSeat(room);
    assert.equal(recentSeat(), undefined);
    values.set("tripwire.ABCD", "secret");
    rememberSeat(room);
    assert.equal(recentSeat(), "ABCD");
    assert.deepEqual(
      Object.keys(JSON.parse(values.get("tripwire.recentRoom"))),
      ["code", "until"],
    );
    forgetSeat("WXYZ");
    assert.equal(recentSeat(), "ABCD");
    forgetSeat("ABCD");
    assert.equal(recentSeat(), undefined);
    values.set(
      "tripwire.recentRoom",
      JSON.stringify({ code: "ABCD", until: 1 }),
    );
    assert.equal(recentSeat(), undefined);
    values.set("tripwire.recentRoom", "malformed");
    assert.equal(recentSeat(), undefined);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
