import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";

const origin = "https://tripwire.test";
const file = new URL("../public/sw.js", import.meta.url);
const source = readFileSync(file, "utf8");

function worker() {
  const events = {};
  const installed = new Map();
  const caches = {
    async open(name) {
      return {
        async addAll(requests) {
          installed.set(name, Array.from(requests));
        },
      };
    },
    async keys() {
      return [...installed.keys()];
    },
    async delete(name) {
      installed.delete(name);
    },
    async match(path, { cacheName }) {
      const url = new URL(path, origin).href;
      if (installed.get(cacheName)?.some((r) => r.url === url))
        return new Response("snapshot " + path);
    },
  };
  const scope = {
    caches,
    URL,
    Response,
    AbortSignal,
    setTimeout: (callback, ms) => setTimeout(callback, ms).unref(),
    Request: class extends Request {
      constructor(path, options) {
        super(new URL(path, origin), options);
      }
    },
    self: {
      location: new URL(file.pathname, origin),
      addEventListener: (name, callback) => (events[name] = callback),
    },
    async fetch(request) {
      if (!scope.online) throw Error("offline");
      return new Response("network " + request.url, { status: scope.status });
    },
  };
  runInNewContext(source, scope);
  function fire(name, request) {
    let result;
    const capture = (promise) => (result = promise);
    events[name]({
      request,
      waitUntil: capture,
      respondWith: capture,
      clientId: scope.clientId,
      resultingClientId: scope.resultingClientId,
    });
    return result;
  }
  function request(path, mode = "cors", method = "GET") {
    return fire("fetch", {
      url: new URL(path, origin).href,
      mode,
      method,
    })?.then((response) => response.text());
  }
  return { installed, fire, request, scope };
}

test("the shell has a unique revision for every release of its contents", async () => {
  const { fire, installed } = worker();
  await fire("install");
  const [[name, assets]] = installed;
  const marker = /const revision = "[0-9a-f]{16}";/;
  const hash = createHash("sha256").update(source.replace(marker, ""));
  for (const request of assets) {
    const { origin: host, pathname, search } = new URL(request.url);
    assert.equal(host, origin);
    assert.equal(search, "");
    assert.doesNotMatch(pathname, /^\/api\//);
    assert.doesNotMatch(pathname, /^\/film\//);
    assert.equal(request.credentials, "omit");
    assert.equal(request.redirect, "error");
    const asset = pathname === "/" ? "index.html" : pathname.slice(1);
    hash.update(asset).update(readFileSync(new URL(asset, file)));
  }
  const revision = hash.digest("hex").slice(0, 16);
  if (name === "tripwire-shell-" + revision) return;
  assert.ok(
    process.argv.includes("--refresh"),
    "Refresh the offline shell with node test/offline.test.js --refresh",
  );
  assert.match(source, marker);
  writeFileSync(file, source.replace(marker, `const revision = "${revision}";`));
});

test("only the public game shell has a fallback, even for invitations", async () => {
  const { fire, request, scope, installed } = worker();
  await fire("install");
  const before = [...installed.keys()];
  scope.online = true;
  assert.equal(await request("/app.js"), "network " + origin + "/app.js");
  const room = "/?room=TEST";
  assert.equal(await request(room, "navigate"), "network " + origin + room);
  scope.online = false;
  for (const path of ["/", "/?practice&look=cat", room]) {
    assert.equal(await request(path, "navigate"), "snapshot /");
  }
  for (const path of ["/app.js", "/practice.js", "/rules.js", "/mobile.css"])
    assert.equal(await request(path), "snapshot " + path);
  assert.equal(request("/api/table", "cors", "POST"), undefined);
  assert.equal(request("/api/health"), undefined);
  assert.equal(request("/app.js", "cors", "POST"), undefined);
  assert.equal(request("https://other.test/app.js"), undefined);
  assert.equal(request("/app.js?room=TEST"), undefined);
  assert.equal(request(room), undefined);
  assert.equal(request("/unknown", "navigate"), undefined);
  assert.deepEqual([...installed.keys()], before);
});

test("a broken connection during launch keeps one snapshot for that page", async () => {
  const { fire, request, scope } = worker();
  await fire("install");
  scope.online = true;
  scope.status = 503;
  scope.resultingClientId = "practice";
  assert.equal(await request("/?practice", "navigate"), "snapshot /");
  scope.status = 200;
  scope.clientId = "practice";
  assert.equal(await request("/app.js"), "snapshot /app.js");
  assert.equal(await request("/practice.js"), "snapshot /practice.js");
  scope.clientId = "new-tab";
  assert.equal(await request("/app.js"), "network " + origin + "/app.js");
  assert.equal(await request("/", "navigate"), "network " + origin + "/");
});

test("old Tripwire snapshots retire only after activation", async () => {
  const { fire, installed } = worker();
  installed.set("unrelated", []);
  installed.set("tripwire-shell-old", []);
  await fire("install");
  assert.equal(installed.size, 3);
  assert.ok(installed.has("tripwire-shell-old"));
  await fire("activate");
  assert.equal(installed.size, 2);
  assert.ok(installed.has("unrelated"));
  assert.ok(!installed.has("tripwire-shell-old"));
});
