import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildSite } from "../scripts/build.mjs";

test("the release shell keeps every public route and caches the emitted dependencies", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "tripwire-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await buildSite(root);
  const read = (path) => readFileSync(join(root, path), "utf8");
  const files = readdirSync(root, { recursive: true });
  for (const path of readdirSync(new URL("../public/", import.meta.url), {
    recursive: true,
  }))
    assert.ok(files.includes(path), path);

  const html = read("index.html");
  const worker = read("sw.js");
  const shell = JSON.parse(worker.match(/const shell = (\[[\s\S]*?\]);/)[1]);
  assert.ok(shell.includes("/"));
  assert.equal(new Set(shell).size, shell.length);
  for (const path of shell) {
    assert.doesNotMatch(path, /^\/(api|film)\/|[?#]/);
    if (path !== "/") assert.ok(files.includes(path.slice(1)), path);
  }
  for (const file of files.filter(
    (p) => p.startsWith("assets/") && p.includes("."),
  ))
    assert.ok(shell.includes("/" + file), file);
  const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
  const sheet = html.match(/<link rel="stylesheet" href="([^"]+)"/)[1];
  assert.match(entry, /^\/assets\/[a-f0-9]{16}\/app\.js$/);
  assert.match(sheet, /^\/assets\/[a-f0-9]{16}\/game\.css$/);
  assert.equal(html.match(/rel="stylesheet"/g).length, 1);
  assert.match(
    read("_headers"),
    /\/assets\/\*\s+Cache-Control: public, max-age=31536000, immutable/,
  );
  assert.match(read(entry), /import\("\.\/qrcode-/);
  assert.match(read(entry), /import\("\.\/browser-/);
  for (const [, path] of read(sheet).matchAll(/url\(["']?([^)"']+)/g))
    assert.ok(shell.includes(path), path);

  await buildSite(root);
  assert.equal(read("index.html"), html);
  assert.equal(read("sw.js"), worker);
});
