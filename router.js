import { parseRoomCode, roomCodeFromBytes } from "./vendor/parlor/core.ts";
import pkg from "./package.json" with { type: "json" };
import { serveFilm } from "./media.js";
import { buildOpenApiSpec } from "./openapi.js";
import { buildLlmsTxt } from "./llms.js";
import {
  createAuth,
  isSupportedAuthPath,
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

// Non-browser headless clients (curl, native iOS, agents) omit Origin on the
// cookie-free /api/table endpoint, while cross-origin browser requests send an
// Origin header that is strictly checked.
function allowedTableOrigin(request, env, url) {
  const header = request.headers.get("origin");
  if (header === null) return true;
  return header === url.origin || (Boolean(env.ORIGIN) && header === env.ORIGIN);
}

const reply = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

const methodNotAllowed = (allow = "GET, HEAD") =>
  reply({ error: "Method not allowed." }, 405, { Allow: allow });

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
    if (request.method !== "GET" && request.method !== "HEAD")
      return methodNotAllowed();
    const version = env.RELEASE_VERSION || `v${pkg.version}`;
    const body = {
      ok: true,
      service: "tripwire",
      status: "ok",
      environment: env.RELEASE ? "production" : "local",
      version,
      releaseVersion: version,
      release: env.RELEASE || "dev",
      signIn: signInStatus(env),
      links: {
        openapi: "/openapi.json",
        llms: "/llms.txt",
      },
    };
    return request.method === "HEAD"
      ? new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          },
        })
      : reply(body);
  }
  if (url.pathname === "/openapi.json") {
    if (request.method !== "GET" && request.method !== "HEAD")
      return methodNotAllowed();
    const { origin } = originsFor(request, env);
    const version = env.RELEASE_VERSION || pkg.version;
    const spec = buildOpenApiSpec({ origin, version });
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache",
    };
    return request.method === "HEAD"
      ? new Response(null, { status: 200, headers })
      : new Response(JSON.stringify(spec, null, 2), { status: 200, headers });
  }
  if (url.pathname === "/llms.txt") {
    if (request.method !== "GET" && request.method !== "HEAD")
      return methodNotAllowed();
    const { origin } = originsFor(request, env);
    const version = env.RELEASE_VERSION || pkg.version;
    const text = buildLlmsTxt({ origin, version });
    const headers = {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    };
    return request.method === "HEAD"
      ? new Response(null, { status: 200, headers })
      : new Response(text, { status: 200, headers });
  }
  if (url.pathname.startsWith("/api/auth/")) {
    if (!isSupportedAuthPath(url.pathname))
      return reply({ error: "Not found." }, 404);
    const status = signInStatus(env);
    if (!status.on) return reply({ error: "Sign-in isn’t set up here." }, 503);
    if (
      url.pathname === "/api/auth/sign-in/magic-link" &&
      request.method === "POST" &&
      !status.email
    ) {
      return reply({ error: "Email sign-in isn’t set up here." }, 503);
    }
    const response = await authFor(request, env).handler(request);
    // Includes redirects, challenges, session lists and auth errors.
    const privateResponse = new Response(response.body, response);
    privateResponse.headers.set("Cache-Control", "no-store");
    return privateResponse;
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
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const ipKey = "tripwire:ip:" + ip;
  const throttled = (error = "Too many requests. Please wait.", seconds = 3) =>
    reply({ error }, 429, { "Retry-After": String(seconds) });
  // Invalid traffic shares one allowance, even across different room codes.
  const invalid = async (error, status = 400) => {
    const rate = await env.TRAFFIC.limit({ key: ipKey });
    return rate.success ? reply({ error }, status) : throttled();
  };
  if (
    request.method !== "POST" ||
    !allowedTableOrigin(request, env, url) ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return invalid("Invalid request.");
  // A returning phone can include 1,024 numeric topic IDs on entry.
  const cmd = await readJson(request.body, 6144);
  if (
    !cmd ||
    typeof cmd.key !== "string" ||
    !/^[a-f0-9-]{36}$/.test(cmd.key) ||
    typeof cmd.type !== "string"
  )
    return invalid("Start a new session.");
  if (["create", "join"].includes(cmd.type)) {
    const limit = await env.ENTRIES.limit({ key: ipKey });
    if (!limit.success)
      return throttled("Too many tries. Wait one minute.", 15);
  }
  const parsedCode = cmd.type === "create" ? null : parseRoomCode(cmd.code);
  if (parsedCode && !parsedCode.ok)
    return invalid("Check the four-character room code.");
  // A busy table must not starve another table on the same Wi-Fi.
  const trafficKey = parsedCode
    ? `tripwire:room:${ip}:${parsedCode.value}`
    : ipKey;
  const rate = await env.TRAFFIC.limit({ key: trafficKey });
  if (!rate.success) return throttled();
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
      // Creates already paid the IP cost above. Include rejected actions
      // as well as unknown seats and rooms, independent of the error wording.
      if (parsedCode && result.error) return invalid(result.error, 409);
      return reply(result, result.error ? 409 : 200);
    }
  }
  return reply({ error: "Could not deal a code. Try again." }, 503);
}
