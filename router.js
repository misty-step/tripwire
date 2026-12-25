import { parseRoomCode, roomCodeFromBytes } from "./vendor/parlor/core.ts";
import pkg from "./package.json" with { type: "json" };
import { serveFilm } from "./media.js";
import {
  createAuth,
  originsFor,
  signInStatus,
  visibleEmail,
} from "./auth.ts";
import {
  cleanHandle,
  deletePasskeyForUser,
  listPasskeys,
  readGames,
  readProfile,
  saveProfileHandle,
  summarizeStats,
  syncAccountData,
} from "./accounts.ts";

async function readJson(body, maxBytes) {
  if (!body) return null;
  const reader = body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, size);
      size += value.length;
    }
    if (size === 0) return {};
    const parsed = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

// One Better Auth instance per D1 binding and origin pair while the isolate lives.
const authCache = new WeakMap();
function authFor(request, env) {
  const { origin, arrives } = originsFor(request, env);
  const key = origin + "|" + arrives;
  let known = authCache.get(env.DB);
  if (!known) authCache.set(env.DB, (known = new Map()));
  let instance = known.get(key);
  if (!instance) known.set(key, (instance = createAuth(env, origin, arrives)));
  return instance;
}

function allowedOrigin(request, env, url) {
  const header = request.headers.get("origin");
  if (!header) return false;
  return header === url.origin || (Boolean(env.ORIGIN) && header === env.ORIGIN);
}

const reply = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

async function handleAccount(request, env, url) {
  const signIn = signInStatus(env);
  const path = url.pathname.slice("/api/account".length);
  const { method } = request;

  if (path === "" && method === "GET") {
    if (!signIn.on || !env.DB) {
      return reply({
        signIn,
        user: null,
        profile: null,
        games: [],
        stats: null,
      });
    }
    const better = authFor(request, env);
    const session = await better.api.getSession({ headers: request.headers });
    const user = session?.user ?? null;
    if (!user) {
      return reply({
        signIn,
        user: null,
        profile: null,
        games: [],
        stats: null,
      });
    }
    const [profile, games, passkeys] = await Promise.all([
      readProfile(env.DB, user.id),
      readGames(env.DB, user.id),
      listPasskeys(env.DB, user.id),
    ]);
    return reply({
      signIn,
      user: {
        id: user.id,
        email: visibleEmail(user.email),
        createdAt: new Date(user.createdAt).getTime(),
        passkeys,
      },
      profile,
      games,
      stats: summarizeStats(games),
    });
  }

  if (!allowedOrigin(request, env, url))
    return reply({ error: "Invalid request." }, 400);

  if (env.TRAFFIC) {
    const keyForLimit =
      "tripwire-account:" +
      (request.headers.get("CF-Connecting-IP") || "local");
    const rate = await env.TRAFFIC.limit({ key: keyForLimit });
    if (!rate.success)
      return reply({ error: "Too many requests. Please wait." }, 429);
  }

  if (!signIn.on || !env.DB)
    return reply({ error: "Sign-in isn’t set up here." }, 503);

  const better = authFor(request, env);

  if (path === "/sign-out" && method === "POST") {
    const out = await better.api.signOut({
      headers: request.headers,
      asResponse: true,
    });
    const headers = new Headers({ "Cache-Control": "no-store" });
    for (const cookie of out.headers.getSetCookie())
      headers.append("Set-Cookie", cookie);
    return Response.json({ ok: true }, { headers });
  }

  const session = await better.api.getSession({ headers: request.headers });
  const user = session?.user ?? null;
  if (!user) return reply({ error: "Sign in first." }, 401);

  if (path === "/sync" && method === "POST") {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "Invalid request." }, 400);
    // Up to 100 game summaries plus 1,024 topic IDs stays well under 128 KiB.
    const data = await readJson(request.body, 131072);
    if (!data) return reply({ error: "Invalid request." }, 400);
    const synced = await syncAccountData(env.DB, user.id, data);
    const passkeys = await listPasskeys(env.DB, user.id);
    return reply({
      ok: true,
      user: {
        id: user.id,
        email: visibleEmail(user.email),
        createdAt: new Date(user.createdAt).getTime(),
        passkeys,
      },
      ...synced,
    });
  }

  if (path === "/profile" && method === "PATCH") {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "Invalid request." }, 400);
    const data = await readJson(request.body, 1024);
    const handle = cleanHandle(data?.handle);
    if (!handle)
      return reply(
        { error: "Enter a display name between 1 and 24 characters." },
        400,
      );
    const profile = await saveProfileHandle(env.DB, user.id, handle);
    return reply({ ok: true, profile });
  }

  const passkeyRoute = path.match(/^\/passkeys\/([A-Za-z0-9_-]{1,64})$/);
  if (passkeyRoute && method === "DELETE") {
    const outcome = await deletePasskeyForUser(
      env.DB,
      user.id,
      passkeyRoute[1],
      Boolean(visibleEmail(user.email)),
    );
    if (!outcome.ok) return reply({ error: outcome.error }, outcome.status);
    const passkeys = await listPasskeys(env.DB, user.id);
    return reply({ ok: true, passkeys });
  }

  return reply({ error: "Not found." }, 404);
}

export async function routeRequest(request, env) {
  const url = new URL(request.url);
  if (
    (url.pathname === "/film/tall.mp4" || url.pathname === "/film/wide.mp4") &&
    (request.method === "GET" || request.method === "HEAD")
  )
    return serveFilm(request, env.ASSETS);
  if (url.pathname === "/api/health") {
    const version = env.RELEASE_VERSION || `v${pkg.version}`;
    return reply({
      service: "tripwire",
      status: "ok",
      environment: env.RELEASE ? "production" : "local",
      version,
      releaseVersion: version,
      release: env.RELEASE || "dev",
      signIn: signInStatus(env),
    });
  }
  if (url.pathname.startsWith("/api/auth/")) {
    const status = signInStatus(env);
    if (!status.on) return reply({ error: "Sign-in isn’t set up here." }, 503);
    if (
      url.pathname === "/api/auth/sign-in/magic-link" &&
      request.method === "POST" &&
      !status.email
    ) {
      return reply({ error: "Email sign-in isn’t set up here." }, 503);
    }
    return authFor(request, env).handler(request);
  }
  if (
    url.pathname === "/api/account" ||
    url.pathname.startsWith("/api/account/")
  ) {
    return handleAccount(request, env, url);
  }
  if (url.pathname !== "/api/table")
    return new Response("Not found", { status: 404 });
  // Table hot-path: never touches D1, cookies, or auth.
  if (
    request.method !== "POST" ||
    !allowedOrigin(request, env, url) ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({ error: "Invalid request." }, 400);
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const ipKey = "tripwire:ip:" + ip;
  // A returning phone can include 1,024 numeric topic IDs on entry.
  const cmd = await readJson(request.body, 6144);
  if (
    !cmd ||
    typeof cmd.key !== "string" ||
    !/^[a-f0-9-]{36}$/.test(cmd.key) ||
    typeof cmd.type !== "string"
  ) {
    const rate = await env.TRAFFIC.limit({ key: ipKey });
    if (!rate.success)
      return reply(
        { error: "Too many requests. Please wait." },
        429,
        { "Retry-After": "3" },
      );
    return reply({ error: "Start a new session." }, 400);
  }
  const parsedCode = cmd.type === "create" ? null : parseRoomCode(cmd.code);
  if (parsedCode && !parsedCode.ok) {
    const rate = await env.TRAFFIC.limit({ key: ipKey });
    if (!rate.success)
      return reply(
        { error: "Too many requests. Please wait." },
        429,
        { "Retry-After": "3" },
      );
    return reply({ error: "Check the four-character room code." }, 400);
  }
  // Scope normal table traffic per (IP, room) so multiple tables on shared
  // house-party Wi-Fi NAT never starve one another, while keeping entries and
  // invalid/unauthenticated requests bounded per IP.
  const trafficKey = parsedCode
    ? `tripwire:room:${ip}:${parsedCode.value}`
    : ipKey;
  const rate = await env.TRAFFIC.limit({ key: trafficKey });
  if (!rate.success)
    return reply(
      { error: "Too many requests. Please wait." },
      429,
      { "Retry-After": "3" },
    );
  if (["create", "join"].includes(cmd.type)) {
    const limit = await env.ENTRIES.limit({ key: ipKey });
    if (!limit.success)
      return reply(
        { error: "Too many tries. Wait one minute." },
        429,
        { "Retry-After": "15" },
      );
  }
  const key = cmd.key;
  delete cmd.key;
  for (let i = 0; i < 5; i++) {
    const code =
      cmd.type === "create"
        ? roomCodeFromBytes(crypto.getRandomValues(new Uint8Array(4)))
        : parsedCode;
    const table = env.ROOMS.getByName(code.value);
    const result = await table.play(code.value, key, cmd);
    if (!result.collision) {
      if (
        parsedCode &&
        (result.error === "Join this room again." ||
          result.error === "No open table with that code.")
      ) {
        const probe = await env.TRAFFIC.limit({ key: ipKey });
        if (!probe.success)
          return reply(
            { error: "Too many requests. Please wait." },
            429,
            { "Retry-After": "3" },
          );
      }
      return reply(result, result.error ? 409 : 200);
    }
  }
  return reply({ error: "Could not deal a code. Try again." }, 503);
}
