// Player profile (display handle + recent seen topics) and completed game
// history stored in D1. Completely decoupled from Durable Object turn hot-paths.
import { normalizeDisplayName, parseRoomCode } from "./vendor/parlor/core.ts";
import { deck } from "./deck.js";

export interface GameStanding {
  seat: number;
  name: string;
  score: number;
}

export interface CompletedGame {
  id: string;
  code: string;
  cycle: number;
  finishedAt: number;
  seat: number;
  handle: string;
  score: number;
  rank: number;
  won: boolean;
  tied: boolean;
  players: GameStanding[];
}

export interface PlayerProfile {
  handle: string;
  recentTopics: number[];
  updatedAt: number;
}

export interface PlayerStats {
  games: number;
  wins: number;
  ties: number;
  bestScore: number;
  totalPoints: number;
}

export interface PasskeySummary {
  id: string;
  name: string;
  deviceType: string;
  createdAt: number | null;
}

const MAX_GAMES = 100;
const MAX_SCORE = 500;
const MIN_TIMESTAMP = 1_577_836_800_000; // 2020-01-01
const MAX_FUTURE_SKEW_MS = 24 * 60 * 60 * 1000;

/** Validates a Tripwire display handle using the same Parlor policy as tables. */
export function cleanHandle(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const normalized = normalizeDisplayName(input);
  if (!normalized.ok) return null;
  if (/[\p{Cc}\p{Cf}]/u.test(normalized.value)) return null;
  return normalized.value;
}

/** Keeps valid, deduplicated topic indices newest-first, capped to the deck size. */
export function cleanTopics(input: unknown): number[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const raw of input) {
    if (
      typeof raw === "number" &&
      Number.isInteger(raw) &&
      raw >= 0 &&
      raw < deck.length &&
      !seen.has(raw)
    ) {
      seen.add(raw);
      out.push(raw);
      if (out.length >= deck.length) break;
    }
  }
  return out;
}

/** Merges incoming recent topics ahead of previously stored topics, deduped. */
export function mergeTopics(existing: number[], incoming: number[]): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const id of [...incoming, ...existing]) {
    if (
      Number.isInteger(id) &&
      id >= 0 &&
      id < deck.length &&
      !seen.has(id)
    ) {
      seen.add(id);
      out.push(id);
      if (out.length >= deck.length) break;
    }
  }
  return out;
}

/** Validates and canonicalizes a completed game summary. Recomputes score, rank,
 * won and tied directly from standings so malformed or forged flags are ignored. */
export function cleanGame(
  input: unknown,
  now = Date.now(),
): CompletedGame | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const code = parseRoomCode(raw.code);
  if (
    typeof raw.id !== "string" ||
    !/^[A-Za-z0-9_-]{6,64}$/.test(raw.id) ||
    !code.ok ||
    typeof raw.cycle !== "number" ||
    !Number.isInteger(raw.cycle) ||
    raw.cycle < 1 ||
    raw.cycle > 999 ||
    typeof raw.finishedAt !== "number" ||
    !Number.isFinite(raw.finishedAt) ||
    raw.finishedAt < MIN_TIMESTAMP ||
    raw.finishedAt > now + MAX_FUTURE_SKEW_MS ||
    typeof raw.seat !== "number" ||
    !Number.isInteger(raw.seat) ||
    raw.seat < 0 ||
    raw.seat > 7 ||
    !Array.isArray(raw.players) ||
    raw.players.length < 4 ||
    raw.players.length > 8
  ) {
    return null;
  }

  const seenSeats = new Set<number>();
  const players: GameStanding[] = [];
  for (const item of raw.players) {
    if (!item || typeof item !== "object") return null;
    const p = item as Record<string, unknown>;
    const name = cleanHandle(p.name);
    if (
      !name ||
      typeof p.seat !== "number" ||
      !Number.isInteger(p.seat) ||
      p.seat < 0 ||
      p.seat > 7 ||
      seenSeats.has(p.seat) ||
      typeof p.score !== "number" ||
      !Number.isInteger(p.score) ||
      p.score < 0 ||
      p.score > MAX_SCORE
    ) {
      return null;
    }
    seenSeats.add(p.seat);
    players.push({ seat: p.seat, name, score: p.score });
  }

  const me = players.find((p) => p.seat === raw.seat);
  if (!me) return null;

  players.sort((a, b) => b.score - a.score || a.seat - b.seat);
  const topScore = players[0].score;
  const rank = players.filter((p) => p.score > me.score).length + 1;
  const winners = players.filter((p) => p.score === topScore);
  const won = me.score === topScore;
  const tied = won && winners.length > 1;

  return {
    id: raw.id,
    code: code.value,
    cycle: raw.cycle,
    finishedAt: Math.trunc(raw.finishedAt),
    seat: me.seat,
    handle: me.name,
    score: me.score,
    rank,
    won,
    tied,
    players,
  };
}

export function summarizeStats(games: CompletedGame[]): PlayerStats {
  let wins = 0;
  let ties = 0;
  let bestScore = 0;
  let totalPoints = 0;
  for (const g of games) {
    if (g.won) {
      if (g.tied) ties++;
      else wins++;
    }
    if (g.score > bestScore) bestScore = g.score;
    totalPoints += g.score;
  }
  return {
    games: games.length,
    wins,
    ties,
    bestScore,
    totalPoints,
  };
}

export async function readProfile(
  db: D1Database,
  userId: string,
): Promise<PlayerProfile> {
  const row = await db
    .prepare(
      'SELECT "handle", "recentTopics", "updatedAt" FROM "player_profile" WHERE "userId" = ?',
    )
    .bind(userId)
    .first<{ handle: string; recentTopics: string; updatedAt: number }>();
  if (!row) return { handle: "", recentTopics: [], updatedAt: 0 };
  let parsed: unknown = [];
  try {
    parsed = JSON.parse(row.recentTopics);
  } catch {
    parsed = [];
  }
  return {
    handle: cleanHandle(row.handle) ?? "",
    recentTopics: cleanTopics(parsed),
    updatedAt: Number(row.updatedAt) || 0,
  };
}

export async function saveProfileHandle(
  db: D1Database,
  userId: string,
  handle: string,
  now = Date.now(),
): Promise<PlayerProfile> {
  const current = await readProfile(db, userId);
  const nextTopics = JSON.stringify(current.recentTopics);
  await db.batch([
    db
      .prepare(
        `INSERT INTO "player_profile" ("userId", "handle", "recentTopics", "updatedAt")
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT ("userId") DO UPDATE SET "handle" = ?2, "updatedAt" = ?4`,
      )
      .bind(userId, handle, nextTopics, now),
    db
      .prepare('UPDATE "user" SET "name" = ?1, "updatedAt" = ?2 WHERE "id" = ?3')
      .bind(handle, new Date(now).toISOString(), userId),
  ]);
  return {
    handle,
    recentTopics: current.recentTopics,
    updatedAt: now,
  };
}

export async function readGames(
  db: D1Database,
  userId: string,
): Promise<CompletedGame[]> {
  const { results } = await db
    .prepare(
      'SELECT "record" FROM "player_game" WHERE "userId" = ? ORDER BY "finishedAt" DESC LIMIT ?',
    )
    .bind(userId, MAX_GAMES)
    .all<{ record: string }>();
  const out: CompletedGame[] = [];
  for (const row of results) {
    try {
      const parsed = JSON.parse(row.record) as CompletedGame;
      if (parsed && typeof parsed.id === "string") out.push(parsed);
    } catch {
      // Ignore corrupt rows defensively.
    }
  }
  return out;
}

export async function listPasskeys(
  db: D1Database,
  userId: string,
): Promise<PasskeySummary[]> {
  const { results } = await db
    .prepare(
      'SELECT "id", "name", "deviceType", "createdAt" FROM "passkey" WHERE "userId" = ? ORDER BY "createdAt" DESC',
    )
    .bind(userId)
    .all<{
      id: string;
      name: string | null;
      deviceType: string;
      createdAt: string | number | null;
    }>();
  return results.map((row) => ({
    id: row.id,
    name: row.name?.trim() || "Device passkey",
    deviceType: row.deviceType || "singleDevice",
    createdAt: row.createdAt ? new Date(row.createdAt).getTime() : null,
  }));
}

export async function deletePasskeyForUser(
  db: D1Database,
  userId: string,
  passkeyId: string,
  hasEmail: boolean,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  // Check for a second sign-in method in the DELETE itself. Two devices
  // removing different keys at once must never both remove the last one.
  const result = await db
    .prepare(
      `DELETE FROM "passkey" WHERE "id" = ?1 AND "userId" = ?2
       AND (?3 = 1 OR EXISTS (
         SELECT 1 FROM "passkey" WHERE "userId" = ?2 AND "id" <> ?1
       ))`,
    )
    .bind(passkeyId, userId, Number(hasEmail))
    .run();
  if (!result.meta.changes) {
    const keys = await listPasskeys(db, userId);
    if (!keys.some((k) => k.id === passkeyId)) {
      return { ok: false, status: 404, error: "Passkey not found." };
    }
    return {
      ok: false,
      status: 409,
      error:
        "Add another passkey before removing your only sign-in method on this account.",
    };
  }
  return { ok: true };
}

/** Merges guest/browser state into the signed-in account.
 * - Adopts incoming display handle only when the account does not yet have one.
 * - Upserts completed game summaries idempotently (never duplicates a game).
 * - Unions recent seen topics newest-first for cross-device deck freshness. */
export async function syncAccountData(
  db: D1Database,
  userId: string,
  payload: {
    handle?: unknown;
    games?: unknown;
    recentTopics?: unknown;
  },
  now = Date.now(),
): Promise<{
  profile: PlayerProfile;
  games: CompletedGame[];
  stats: PlayerStats;
  adoptedHandle: boolean;
  addedGames: number;
}> {
  const current = await readProfile(db, userId);
  const candidateHandle = cleanHandle(payload.handle);
  const adoptedHandle = Boolean(!current.handle && candidateHandle);
  const nextHandle = current.handle || candidateHandle || "";
  const incomingTopics = cleanTopics(payload.recentTopics);
  const mergedTopics = mergeTopics(current.recentTopics, incomingTopics);
  const topicsChanged =
    mergedTopics.length !== current.recentTopics.length ||
    mergedTopics.some((id, idx) => id !== current.recentTopics[idx]);

  const statements: D1PreparedStatement[] = [];
  if (adoptedHandle || topicsChanged || current.updatedAt === 0) {
    statements.push(
      db
        .prepare(
          `INSERT INTO "player_profile" ("userId", "handle", "recentTopics", "updatedAt")
           VALUES (?1, ?2, ?3, ?4)
           ON CONFLICT ("userId") DO UPDATE SET
             "handle" = CASE WHEN "player_profile"."handle" = '' THEN ?2 ELSE "player_profile"."handle" END,
             "recentTopics" = ?3,
             "updatedAt" = ?4`,
        )
        .bind(userId, nextHandle, JSON.stringify(mergedTopics), now),
    );
    if (adoptedHandle) {
      statements.push(
        db
          .prepare(
            'UPDATE "user" SET "name" = ?1, "updatedAt" = ?2 WHERE "id" = ?3 AND "name" = \'\'',
          )
          .bind(nextHandle, new Date(now).toISOString(), userId),
      );
    }
  }

  const incomingGames = Array.isArray(payload.games)
    ? payload.games
        .slice(0, MAX_GAMES)
        .map((g) => cleanGame(g, now))
        .filter((g): g is CompletedGame => g !== null)
    : [];

  let addedGames = 0;
  for (const game of incomingGames) {
    statements.push(
      db
        .prepare(
          `INSERT INTO "player_game" ("userId", "gameId", "finishedAt", "record")
           VALUES (?1, ?2, ?3, ?4)
           ON CONFLICT ("userId", "gameId") DO NOTHING`,
        )
        .bind(userId, game.id, game.finishedAt, JSON.stringify(game)),
    );
  }

  if (statements.length) {
    const results = await db.batch(statements);
    // Count inserted game rows (the trailing statements after profile writes).
    const gameOffset = statements.length - incomingGames.length;
    for (let i = gameOffset; i < results.length; i++) {
      addedGames += Number(results[i]?.meta?.changes ?? 0);
    }
  }

  const [profile, games] = await Promise.all([
    readProfile(db, userId),
    readGames(db, userId),
  ]);
  return {
    profile,
    games,
    stats: summarizeStats(games),
    adoptedHandle,
    addedGames,
  };
}
