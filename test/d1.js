import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";

/** In-memory SQLite implementing the Cloudflare D1 subset used by Tripwire and
 * Better Auth, loaded directly from migrations/*.sql. */
export function createTestD1({ onQuery } = {}) {
  const db = new DatabaseSync(":memory:");
  const migrationsDir = new URL("../migrations/", import.meta.url);
  for (const file of readdirSync(migrationsDir).sort()) {
    if (file.endsWith(".sql")) {
      db.exec(readFileSync(new URL(file, migrationsDir), "utf8"));
    }
  }
  const run = (sql, args) => {
    onQuery?.(sql, args);
    const stmt = db.prepare(sql);
    const results = stmt.all(...args);
    const changes = Number(db.prepare("SELECT changes() AS n").get().n);
    return { results, success: true, meta: { changes, last_row_id: null } };
  };
  const statement = (sql, args = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => {
      onQuery?.(sql, args);
      return db.prepare(sql).get(...args) ?? null;
    },
    all: async () => run(sql, args),
    run: async () => run(sql, args),
  });
  return {
    prepare: (sql) => statement(sql),
    exec: async (sql) => {
      onQuery?.(sql, []);
      return db.exec(sql);
    },
    batch: async (list) => Promise.all(list.map((s) => s.all())),
    close: () => db.close(),
  };
}
