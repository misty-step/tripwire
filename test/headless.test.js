import test from "node:test";
import assert from "node:assert/strict";
import { routeRequest } from "../router.js";
import { AUTH_ROUTES } from "../auth.ts";
import { newRoom, move, RuleError, check } from "../game.js";
import { createTestD1 } from "./d1.js";

const ORIGIN = "https://tripwire.test";

/** Minimal Draft 2020-12 / OpenAPI 3.1 schema validator for live contract checks. */
function validateSchema(spec, schema, value, path = "$") {
  if (!schema) return [];
  if (schema.$ref) {
    const name = schema.$ref.replace("#/components/schemas/", "");
    const resolved = spec.components?.schemas?.[name];
    if (!resolved) return [`${path}: unresolved ref ${schema.$ref}`];
    return validateSchema(spec, resolved, value, path);
  }
  const errors = [];
  if (schema.oneOf) {
    const matches = schema.oneOf.filter(
      (branch) => validateSchema(spec, branch, value, path).length === 0,
    );
    if (matches.length !== 1) {
      errors.push(`${path}: expected exactly 1 oneOf match, got ${matches.length}`);
    }
    return errors;
  }
  if (schema.const !== undefined && value !== schema.const) {
    errors.push(`${path}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: ${JSON.stringify(value)} not in enum ${JSON.stringify(schema.enum)}`);
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const ok = types.some((t) => {
      if (t === "null") return value === null;
      if (t === "array") return Array.isArray(value);
      if (t === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
      if (t === "integer") return typeof value === "number" && Number.isInteger(value);
      return typeof value === t;
    });
    if (!ok) {
      errors.push(`${path}: expected type ${types.join("|")}, got ${value === null ? "null" : Array.isArray(value) ? "array" : typeof value}`);
      return errors;
    }
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum)
      errors.push(`${path}: ${value} < minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum)
      errors.push(`${path}: ${value} > maximum ${schema.maximum}`);
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength)
      errors.push(`${path}: length ${value.length} < minLength ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength)
      errors.push(`${path}: length ${value.length} > maxLength ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      errors.push(`${path}: ${JSON.stringify(value)} does not match /${schema.pattern}/`);
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((item, i) => {
      errors.push(...validateSchema(spec, schema.items, item, `${path}[${i}]`));
    });
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    if (schema.required) {
      for (const req of schema.required) {
        if (!(req in value)) errors.push(`${path}: missing required field "${req}"`);
      }
    }
    const props = schema.properties || {};
    for (const [k, v] of Object.entries(value)) {
      if (k in props) {
        errors.push(...validateSchema(spec, props[k], v, `${path}.${k}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}: unexpected property "${k}"`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        errors.push(...validateSchema(spec, schema.additionalProperties, v, `${path}.${k}`));
      }
    }
  }
  return errors;
}

function createLiveEnv() {
  const inbox = [];
  const db = createTestD1();
  const rooms = new Map();
  let clock = Date.now();

  const env = {
    RELEASE: "sha-headless-test",
    DB: db,
    BETTER_AUTH_SECRET: "k7Qm2xV9pL4tR8wZ1nB6cY3hJ5dF0gSaUeXoIrTyWv",
    EMAIL: { send: async (msg) => inbox.push(msg) },
    EMAIL_FROM: "tripwire@forms.mistystep.io",
    TRAFFIC: { limit: async () => ({ success: true }) },
    ENTRIES: { limit: async () => ({ success: true }) },
    ROOMS: {
      getByName(code) {
        return {
          async play(roomCode, token, cmd) {
            let s = rooms.get(roomCode);
            if (s?.expires <= clock) s = null;
            if (cmd.type === "create" && s) return { collision: true };
            try {
              if (
                cmd.type !== "create" &&
                cmd.type !== "join" &&
                !s?.members.some((m) => m.playerId === token)
              ) {
                return { error: "Join this room again." };
              }
              if (!s) {
                check(cmd.type === "create", "No open table with that code.");
                s = newRoom(roomCode, clock);
              }
              const result = move(s, token, cmd, clock);
              if (s.members.length === 0) rooms.delete(roomCode);
              else rooms.set(roomCode, s);
              return { room: result };
            } catch (e) {
              if (e instanceof RuleError) return { error: e.message };
              throw e;
            }
          },
        };
      },
    },
  };

  return {
    env,
    db,
    inbox,
    rooms,
    advance: (ms) => {
      clock += ms;
    },
  };
}

test("GET /api/health, /openapi.json, and /llms.txt satisfy Headless-by-Default discovery parity", async (t) => {
  const site = createLiveEnv();
  t.after(() => site.db.close());

  const healthRes = await routeRequest(new Request(ORIGIN + "/api/health"), site.env);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.service, "tripwire");
  assert.equal(health.status, "ok");
  assert.equal(health.release, "sha-headless-test");
  assert.match(health.version, /^v\d+\.\d+\.\d+/);
  assert.deepEqual(health.links, {
    openapi: "/openapi.json",
    llms: "/llms.txt",
  });

  // HEAD works and non-GET/HEAD returns 405
  assert.equal(
    (await routeRequest(new Request(ORIGIN + "/api/health", { method: "HEAD" }), site.env)).status,
    200,
  );
  const healthPost = await routeRequest(
    new Request(ORIGIN + "/api/health", { method: "POST" }),
    site.env,
  );
  assert.equal(healthPost.status, 405);
  assert.equal(healthPost.headers.get("allow"), "GET, HEAD");

  // OpenAPI 3.1.0 spec
  const specRes = await routeRequest(new Request(ORIGIN + "/openapi.json"), site.env);
  assert.equal(specRes.status, 200);
  assert.match(specRes.headers.get("content-type"), /^application\/json/);
  const spec = await specRes.json();
  assert.equal(spec.openapi, "3.1.0");
  assert.equal(spec.servers[0].url, ORIGIN);
  assert.equal(
    (await routeRequest(new Request(ORIGIN + "/openapi.json", { method: "HEAD" }), site.env)).status,
    200,
  );
  assert.equal(
    (await routeRequest(new Request(ORIGIN + "/openapi.json", { method: "POST" }), site.env)).status,
    405,
  );

  // Validate health payload against OpenAPI HealthResponse schema
  assert.deepEqual(
    validateSchema(spec, spec.paths["/api/health"].get.responses["200"].content["application/json"].schema, health),
    [],
  );

  // Every route in Tripwire is documented with explicit security and unique operationId
  const expectedPaths = [
    "/api/health",
    "/openapi.json",
    "/llms.txt",
    "/api/table",
    "/api/account",
    "/api/account/sync",
    "/api/account/profile",
    "/api/account/passkeys/{id}",
    "/api/account/sign-out",
    "/film/tall.mp4",
    "/film/wide.mp4",
    ...AUTH_ROUTES.map((r) => r.path),
  ];
  assert.deepEqual(Object.keys(spec.paths).sort(), [...expectedPaths].sort());

  const opIds = new Set();
  for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
    for (const method of ["get", "post", "patch", "put", "delete", "head"]) {
      const op = pathItem[method];
      if (!op) continue;
      assert.ok(op.operationId, `${method.toUpperCase()} ${pathKey} missing operationId`);
      assert.ok(!opIds.has(op.operationId), `Duplicate operationId ${op.operationId}`);
      opIds.add(op.operationId);
      assert.ok(
        Array.isArray(op.security),
        `${method.toUpperCase()} ${pathKey} must declare explicit security array`,
      );
      assert.ok(Array.isArray(op.tags) && op.tags.length > 0, `${method} ${pathKey} missing tags`);
    }
  }

  // Every AUTH_ROUTES method+path pair exists in spec
  for (const route of AUTH_ROUTES) {
    assert.ok(
      spec.paths[route.path]?.[route.method.toLowerCase()],
      `OpenAPI missing ${route.method} ${route.path}`,
    );
  }

  // Disabled/unsupported Better Auth routes return 404
  const disabledAuth = await routeRequest(
    new Request(ORIGIN + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ email: "a@example.com", password: "secret" }),
    }),
    site.env,
  );
  assert.equal(disabledAuth.status, 404);

  // /llms.txt parity with /openapi.json
  const llmsRes = await routeRequest(new Request(ORIGIN + "/llms.txt"), site.env);
  assert.equal(llmsRes.status, 200);
  assert.equal(llmsRes.headers.get("content-type"), "text/plain; charset=utf-8");
  const llms = await llmsRes.text();
  assert.ok(llms.includes(ORIGIN));
  for (const p of expectedPaths) {
    assert.ok(llms.includes(p), `/llms.txt missing path ${p}`);
  }
  for (const cmd of [
    "create",
    "join",
    "sync",
    "leave",
    "remove",
    "reset",
    "start",
    "pick",
    "close",
    "speak",
    "skip",
    "score",
    "next",
  ]) {
    assert.ok(llms.includes(cmd), `/llms.txt missing table command ${cmd}`);
  }
  assert.equal(
    (await routeRequest(new Request(ORIGIN + "/llms.txt", { method: "HEAD" }), site.env)).status,
    200,
  );
  assert.equal(
    (await routeRequest(new Request(ORIGIN + "/llms.txt", { method: "DELETE" }), site.env)).status,
    405,
  );
});

test("headless agent plays a complete 4-player game end-to-end without Origin header and matches OpenAPI schemas", async (t) => {
  const site = createLiveEnv();
  t.after(() => site.db.close());

  const spec = await (
    await routeRequest(new Request(ORIGIN + "/openapi.json"), site.env)
  ).json();
  const tableOkSchema =
    spec.paths["/api/table"].post.responses["200"].content["application/json"].schema;
  const errorSchema = spec.components.schemas.ErrorResponse;

  // Non-browser headless requests omit Origin and succeed
  async function postTable(body, extraHeaders = {}) {
    const res = await routeRequest(
      new Request(ORIGIN + "/api/table", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.25",
          ...extraHeaders,
        },
        body: JSON.stringify(body),
      }),
      site.env,
    );
    assert.equal(res.headers.get("cache-control"), "no-store");
    const data = await res.json();
    if (res.status === 200) {
      assert.deepEqual(validateSchema(spec, tableOkSchema, data), []);
    } else {
      assert.deepEqual(validateSchema(spec, errorSchema, data), []);
    }
    return { status: res.status, data };
  }

  // Disallowed browser Origin is still rejected
  const evilOrigin = await postTable(
    { key: crypto.randomUUID(), type: "create", name: "Evil", version: 2 },
    { origin: "https://evil.example" },
  );
  assert.equal(evilOrigin.status, 400);

  const keys = Array.from({ length: 4 }, () => crypto.randomUUID());
  const names = ["Ava", "Ben", "Cid", "Dot"];

  // 1. Create room
  const created = await postTable({
    key: keys[0],
    type: "create",
    name: names[0],
    version: 2,
  });
  assert.equal(created.status, 200);
  const code = created.data.room.code;
  assert.equal(created.data.room.phase, "lobby");

  // 2. Join players 1..3
  for (let i = 1; i < 4; i++) {
    const joined = await postTable({
      key: keys[i],
      type: "join",
      code,
      name: names[i],
      version: 2,
    });
    assert.equal(joined.status, 200);
    assert.equal(joined.data.room.me, i);
  }

  // 3. Start match
  const started = await postTable({
    key: keys[0],
    type: "start",
    code,
    cycle: 0,
    turn: 0,
    phase: "lobby",
    version: 2,
  });
  assert.equal(started.status, 200);
  assert.equal(started.data.room.phase, "predict");
  assert.equal(started.data.room.prompt, undefined, "Speaker must not see prompt during predict");
  assert.equal(started.data.room.words, undefined, "Speaker must not see words during predict");

  // 4. Listeners sync and lock predictions (quick pick + two custom write-ins)
  const p1Sync = await postTable({ key: keys[1], type: "sync", code, version: 2 });
  assert.equal(p1Sync.data.room.words.length, 8);
  assert.ok(typeof p1Sync.data.room.prompt === "string");

  await postTable({
    key: keys[1],
    type: "pick",
    code,
    cycle: 1,
    turn: 0,
    phase: "predict",
    word: 0,
    version: 2,
  });
  await postTable({
    key: keys[2],
    type: "pick",
    code,
    cycle: 1,
    turn: 0,
    phase: "predict",
    word: "sneakers",
    version: 2,
  });
  const ready = await postTable({
    key: keys[3],
    type: "pick",
    code,
    cycle: 1,
    turn: 0,
    phase: "predict",
    word: "kicks",
    version: 2,
  });
  assert.equal(ready.data.room.phase, "ready");

  // 5. Speaker starts 5-second Rush clock
  const talk = await postTable({
    key: keys[0],
    type: "speak",
    code,
    cycle: 1,
    turn: 0,
    phase: "ready",
    rush: true,
    version: 2,
  });
  assert.equal(talk.data.room.phase, "talk");
  assert.equal(talk.data.room.seconds, 5);
  assert.ok(talk.data.room.ends > talk.data.room.now);

  // Listener sees own pickWord during talk
  const listenerTalk = await postTable({ key: keys[2], type: "sync", code, version: 2 });
  assert.equal(listenerTalk.data.room.pickWord, "sneakers");
  assert.equal(listenerTalk.data.room.words, undefined);

  // 6. Clock expires -> judge -> score with synonym grouping
  site.advance(5001);
  const judge = await postTable({ key: keys[0], type: "sync", code, version: 2 });
  assert.equal(judge.data.room.phase, "judge");
  const sneakersIdx = judge.data.room.words.indexOf("sneakers");
  const kicksIdx = judge.data.room.words.indexOf("kicks");
  assert.ok(sneakersIdx >= 8 && kicksIdx >= 8);

  const reveal = await postTable({
    key: keys[0],
    type: "score",
    code,
    cycle: 1,
    turn: 0,
    phase: "judge",
    heard: [0, kicksIdx],
    count: 3,
    groups: [[kicksIdx, sneakersIdx]],
    version: 2,
  });
  assert.equal(reveal.data.room.phase, "reveal");
  assert.equal(reveal.data.room.result.bonus, 1);
  // Seat 1 stole word 0 (+1), seats 2 & 3 split grouped kicks/sneakers (0), speaker keeps 2 + 1 bonus = 3
  assert.deepEqual(reveal.data.room.result.delta, { 0: 3, 1: 1, 2: 0, 3: 0 });

  // 7. Complete remaining 3 turns (using skip) to reach final
  for (let turn = 1; turn < 4; turn++) {
    const next = await postTable({
      key: keys[0],
      type: "next",
      code,
      cycle: 1,
      turn: turn - 1,
      phase: "reveal",
      version: 2,
    });
    assert.equal(next.data.room.phase, "predict");
    const skipped = await postTable({
      key: keys[0],
      type: "skip",
      code,
      cycle: 1,
      turn,
      phase: "predict",
      version: 2,
    });
    assert.equal(skipped.data.room.phase, "reveal");
    assert.equal(skipped.data.room.result.skipped, true);
  }
  const final = await postTable({
    key: keys[0],
    type: "next",
    code,
    cycle: 1,
    turn: 3,
    phase: "reveal",
    version: 2,
  });
  assert.equal(final.data.room.phase, "final");

  // 8. Reset to lobby and leave
  const reset = await postTable({
    key: keys[0],
    type: "reset",
    code,
    cycle: 1,
    turn: 3,
    phase: "final",
    version: 2,
  });
  assert.equal(reset.data.room.phase, "lobby");

  const left = await postTable({
    key: keys[3],
    type: "leave",
    code,
    cycle: 1,
    turn: 0,
    phase: "lobby",
    version: 2,
  });
  assert.deepEqual(left.data, { room: null });
});

test("all documented /api/account and /api/auth endpoints conform to live OpenAPI schemas", async (t) => {
  const site = createLiveEnv();
  t.after(() => site.db.close());

  const spec = await (
    await routeRequest(new Request(ORIGIN + "/openapi.json"), site.env)
  ).json();

  let cookie = "";
  async function req(path, method = "GET", body, extraHeaders = {}) {
    const res = await routeRequest(
      new Request(ORIGIN + path, {
        method,
        headers: {
          origin: ORIGIN,
          "cf-connecting-ip": "198.51.100.77",
          ...(cookie ? { cookie } : {}),
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...extraHeaders,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
      site.env,
    );
    for (const set of res.headers.getSetCookie()) {
      const [pair] = set.split(";");
      const name = pair.split("=")[0];
      const parts = cookie
        .split("; ")
        .filter((c) => c && !c.startsWith(name + "="));
      if (!/Max-Age=0/i.test(set)) parts.push(pair);
      cookie = parts.join("; ");
    }
    return res;
  }

  const checkResponse = async (pathTemplate, method, res) => {
    assert.equal(res.headers.get("cache-control"), "no-store", pathTemplate);
    const op = spec.paths[pathTemplate][method.toLowerCase()];
    const respSpec = op.responses[String(res.status)];
    assert.ok(
      respSpec,
      `${method} ${pathTemplate} returned undocumented status ${res.status}`,
    );
    const jsonSchema = respSpec.content?.["application/json"]?.schema;
    if (jsonSchema) {
      const data = await res.json();
      assert.deepEqual(validateSchema(spec, jsonSchema, data), []);
      return data;
    }
    return null;
  };

  // Anonymous probes
  await checkResponse("/api/auth/ok", "GET", await req("/api/auth/ok"));
  const anonSession = await checkResponse(
    "/api/auth/get-session",
    "GET",
    await req("/api/auth/get-session"),
  );
  assert.equal(anonSession, null);
  const anonAccount = await checkResponse("/api/account", "GET", await req("/api/account"));
  assert.equal(anonAccount.user, null);

  // Passkey option generation & missing-body error contracts
  await checkResponse(
    "/api/auth/passkey/generate-register-options",
    "GET",
    await req("/api/auth/passkey/generate-register-options?name=TestKey"),
  );
  const badReg = await req("/api/auth/passkey/verify-registration", "POST", {});
  assert.equal(badReg.status, 400);
  await checkResponse("/api/auth/passkey/verify-registration", "POST", badReg);

  await checkResponse(
    "/api/auth/passkey/generate-authenticate-options",
    "GET",
    await req("/api/auth/passkey/generate-authenticate-options"),
  );
  const badAuth = await req("/api/auth/passkey/verify-authentication", "POST", {});
  assert.equal(badAuth.status, 400);
  await checkResponse("/api/auth/passkey/verify-authentication", "POST", badAuth);

  // Magic-link sign-in flow
  const ml = await req("/api/auth/sign-in/magic-link", "POST", {
    email: "agent@example.com",
    callbackURL: "/?account&signed-in",
  });
  assert.equal(ml.status, 200);
  await checkResponse("/api/auth/sign-in/magic-link", "POST", ml);

  const link = site.inbox.at(-1).text.match(/https:\/\/\S+/)[0];
  const verified = await req(link.slice(ORIGIN.length));
  assert.equal(verified.status, 302);
  await checkResponse("/api/auth/magic-link/verify", "GET", verified);

  const missingOrigin = await req("/api/auth/update-user", "POST", { name: "Test" }, { origin: "" });
  assert.equal(missingOrigin.status, 403);
  await checkResponse("/api/auth/update-user", "POST", missingOrigin);

  // Signed-in session, account, profile, sync, passkeys & sessions endpoints
  const liveSession = await checkResponse(
    "/api/auth/get-session",
    "GET",
    await req("/api/auth/get-session"),
  );
  assert.equal(liveSession.user.email, "agent@example.com");

  await checkResponse("/api/account", "GET", await req("/api/account"));

  const synced = await checkResponse(
    "/api/account/sync",
    "POST",
    await req("/api/account/sync", "POST", {
      handle: "AgentAva",
      recentTopics: [0, 1, 2],
      games: [],
    }),
  );
  assert.equal(synced.profile.handle, "AgentAva");

  const patched = await checkResponse(
    "/api/account/profile",
    "PATCH",
    await req("/api/account/profile", "PATCH", { handle: "AgentAva2" }),
  );
  assert.equal(patched.profile.handle, "AgentAva2");

  const missingPk = await req("/api/account/passkeys/nonexistent", "DELETE");
  assert.equal(missingPk.status, 404);
  await checkResponse("/api/account/passkeys/{id}", "DELETE", missingPk);

  const pkList = await checkResponse(
    "/api/auth/passkey/list-user-passkeys",
    "GET",
    await req("/api/auth/passkey/list-user-passkeys"),
  );
  assert.deepEqual(pkList, []);

  const updatedUser = await checkResponse(
    "/api/auth/update-user",
    "POST",
    await req("/api/auth/update-user", "POST", { name: "AgentAva2" }),
  );
  assert.equal(updatedUser.status, true);

  const sessions = await checkResponse(
    "/api/auth/list-sessions",
    "GET",
    await req("/api/auth/list-sessions"),
  );
  assert.ok(sessions.length >= 1);

  await checkResponse(
    "/api/auth/revoke-other-sessions",
    "POST",
    await req("/api/auth/revoke-other-sessions", "POST", {}),
  );

  // Sign out via /api/account/sign-out and verify session is cleared
  await checkResponse(
    "/api/account/sign-out",
    "POST",
    await req("/api/account/sign-out", "POST"),
  );
  const afterSignOut = await checkResponse(
    "/api/auth/get-session",
    "GET",
    await req("/api/auth/get-session"),
  );
  assert.equal(afterSignOut, null);

  // Idempotent Better Auth sign-out
  await checkResponse(
    "/api/auth/sign-out",
    "POST",
    await req("/api/auth/sign-out", "POST"),
  );
});

test("OpenAPI and /llms.txt match browser create/sync payloads, 36-char write-in cap, and exact Better Auth cookie names", async (t) => {
  const site = createLiveEnv();
  t.after(() => site.db.close());

  const spec = await (
    await routeRequest(new Request(ORIGIN + "/openapi.json"), site.env)
  ).json();
  const llms = await (
    await routeRequest(new Request(ORIGIN + "/llms.txt"), site.env)
  ).text();
  const tableReqSchema =
    spec.paths["/api/table"].post.requestBody.content["application/json"].schema;
  const tableResSchema =
    spec.paths["/api/table"].post.responses["200"].content["application/json"].schema;

  const post = async (payload) => {
    const res = await routeRequest(
      new Request(ORIGIN + "/api/table", {
        method: "POST",
        headers: {
          origin: ORIGIN,
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.55",
        },
        body: JSON.stringify(payload),
      }),
      site.env,
    );
    return { status: res.status, data: await res.json() };
  };

  // 1. Browser create payload sends code: "" and recent: []
  const keys = [
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  ];
  const browserCreate = {
    key: keys[0],
    type: "create",
    code: "",
    version: 2,
    name: "Alice",
    recent: [],
  };
  assert.deepEqual(validateSchema(spec, tableReqSchema, browserCreate), []);
  const created = await post(browserCreate);
  assert.equal(created.status, 200);
  assert.deepEqual(validateSchema(spec, tableResSchema, created.data), []);
  const code = created.data.room.code;

  // 2. Browser sync polling sends phase, cycle, and turn alongside code
  const browserSync = {
    key: keys[0],
    type: "sync",
    code,
    phase: created.data.room.phase,
    cycle: created.data.room.cycle,
    turn: created.data.room.turn,
    version: 2,
  };
  assert.deepEqual(validateSchema(spec, tableReqSchema, browserSync), []);
  const synced = await post(browserSync);
  assert.equal(synced.status, 200);
  assert.deepEqual(validateSchema(spec, tableResSchema, synced.data), []);

  // Join 3 more players and start
  for (let i = 1; i < 4; i++) {
    const joinCmd = {
      key: keys[i],
      type: "join",
      code,
      name: ["", "Ben", "Cara", "Dan"][i],
      recent: [],
      version: 2,
    };
    assert.deepEqual(validateSchema(spec, tableReqSchema, joinCmd), []);
    const joined = await post(joinCmd);
    assert.equal(joined.status, 200);
  }
  const started = await post({
    key: keys[0],
    type: "start",
    code,
    cycle: 0,
    turn: 0,
    phase: "lobby",
    version: 2,
  });
  assert.equal(started.status, 200);

  // 3. Write-in cap: 37-40 chars rejected by BOTH OpenAPI schema and live game; 36 chars accepted by BOTH
  assert.match(llms, /1–36 chars/);
  assert.doesNotMatch(llms, /1–40 chars/);
  for (const len of [37, 38, 39, 40]) {
    const tooLong = {
      key: keys[1],
      type: "pick",
      code,
      cycle: 1,
      turn: 0,
      phase: "predict",
      word: "x".repeat(len),
      version: 2,
    };
    assert.ok(
      validateSchema(spec, tableReqSchema, tooLong).length > 0,
      `OpenAPI must reject ${len}-char write-in`,
    );
    const res = await post(tooLong);
    assert.equal(res.status, 409, `Game must reject ${len}-char write-in`);
  }
  const exactMax = {
    key: keys[1],
    type: "pick",
    code,
    cycle: 1,
    turn: 0,
    phase: "predict",
    word: "x".repeat(36),
    version: 2,
  };
  assert.deepEqual(validateSchema(spec, tableReqSchema, exactMax), []);
  const accepted = await post(exactMax);
  assert.equal(accepted.status, 200);
  assert.deepEqual(validateSchema(spec, tableResSchema, accepted.data), []);

  // 4. Passkey challenge & session cookie names match live Set-Cookie on both HTTPS and local HTTP
  for (const [baseOrigin, expectedPasskey, expectedSession] of [
    [ORIGIN, "__Secure-better-auth.better-auth-passkey", "__Secure-better-auth.session_token"],
    ["http://127.0.0.1:8787", "better-auth.better-auth-passkey", "better-auth.session_token"],
  ]) {
    const oSpec = await (
      await routeRequest(new Request(baseOrigin + "/openapi.json"), site.env)
    ).json();
    const oLlms = await (
      await routeRequest(new Request(baseOrigin + "/llms.txt"), site.env)
    ).text();
    assert.equal(oSpec.components.securitySchemes.PasskeyChallengeCookie.name, expectedPasskey);
    assert.equal(oSpec.components.securitySchemes.SessionCookie.name, expectedSession);
    assert.ok(oLlms.includes(expectedPasskey));
    assert.ok(oLlms.includes(expectedSession));

    for (const ep of [
      "/api/auth/passkey/generate-register-options?name=ProbeKey",
      "/api/auth/passkey/generate-authenticate-options",
    ]) {
      const optRes = await routeRequest(
        new Request(baseOrigin + ep, { headers: { "cf-connecting-ip": "203.0.113.55" } }),
        site.env,
      );
      assert.equal(optRes.status, 200);
      const setCookieNames = optRes.headers
        .getSetCookie()
        .map((c) => c.split(";")[0].split("=")[0]);
      assert.ok(
        setCookieNames.includes(expectedPasskey),
        `${baseOrigin}${ep} Set-Cookie ${JSON.stringify(setCookieNames)} must include ${expectedPasskey}`,
      );
    }

    const email = baseOrigin.startsWith("https") ? "https@example.com" : "http@example.com";
    const mlRes = await routeRequest(
      new Request(baseOrigin + "/api/auth/sign-in/magic-link", {
        method: "POST",
        headers: {
          origin: baseOrigin,
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.55",
        },
        body: JSON.stringify({ email, callbackURL: "/?account&signed-in" }),
      }),
      site.env,
    );
    assert.equal(mlRes.status, 200);
    const verifyUrl = site.inbox.at(-1).text.match(/https?:\/\/\S+/)[0];
    const verifyRes = await routeRequest(
      new Request(verifyUrl, { headers: { "cf-connecting-ip": "203.0.113.55" } }),
      site.env,
    );
    assert.equal(verifyRes.status, 302);
    const sessionCookieNames = verifyRes.headers
      .getSetCookie()
      .map((c) => c.split(";")[0].split("=")[0]);
    assert.ok(
      sessionCookieNames.includes(expectedSession),
      `${baseOrigin} magic-link verify Set-Cookie ${JSON.stringify(sessionCookieNames)} must include ${expectedSession}`,
    );
  }
});

test("non-redirect email verification and throttling match the private auth contract", async (t) => {
  const { env, db, inbox } = createLiveEnv();
  t.after(() => db.close());
  const spec = await (await routeRequest(new Request(ORIGIN + "/openapi.json"), env)).json();
  const sendPath = "/api/auth/sign-in/magic-link";
  const verifyPath = "/api/auth/magic-link/verify";
  const headers = { origin: ORIGIN, "content-type": "application/json", "cf-connecting-ip": "198.51.100.27" };
  const send = () => routeRequest(new Request(ORIGIN + sendPath, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "rory@example.com" }),
  }), env);
  assert.equal((await send()).status, 200);
  const link = new URL(inbox.at(-1).text.match(/https:\/\/\S+/)[0]);
  link.searchParams.delete("callbackURL");
  const verified = await routeRequest(new Request(link, { headers }), env);
  assert.equal(verified.status, 200);
  assert.equal(verified.headers.get("cache-control"), "no-store");
  const data = await verified.json();
  const schema = spec.paths[verifyPath].get.responses[200].content["application/json"].schema;
  assert.deepEqual(validateSchema(spec, schema, data), []);
  assert.ok(data.token === data.session.token);
  for (let i = 0; i < 2; i++) assert.equal((await send()).status, 200);
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("cache-control"), "no-store");
  assert.ok(Number(limited.headers.get("X-Retry-After")) > 0);
  const response = spec.paths[sendPath].post.responses[429];
  assert.ok(response.headers["X-Retry-After"]);
  assert.deepEqual(validateSchema(spec, response.content["application/json"].schema, await limited.json()), []);
});
