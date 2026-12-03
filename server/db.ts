import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../data");
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "school-hub.sqlite");
export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS poly_times (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    track_id TEXT NOT NULL,
    time_ms INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS kirilion_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS fortnite_kills (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    kills INTEGER NOT NULL DEFAULT 0,
    deaths INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_poly_track_time ON poly_times(track_id, time_ms);
  CREATE INDEX IF NOT EXISTS idx_kirilion_score ON kirilion_scores(score DESC);
`);

const passwordsPath = path.join(dataDir, "passwords.txt");

export function syncPasswordFile() {
  const rows = db
    .prepare("SELECT username, password, created_at FROM users ORDER BY username")
    .all() as { username: string; password: string; created_at: string }[];
  const header =
    "# School Hub password recovery file (kept on this laptop only)\n" +
    "# username | password | created_at\n";
  const body = rows.map((r) => `${r.username} | ${r.password} | ${r.created_at}`).join("\n");
  fs.writeFileSync(passwordsPath, header + body + (rows.length ? "\n" : ""), "utf8");
}

export type User = { id: number; username: string; password: string };

export function getUserByUsername(username: string): User | undefined {
  return db
    .prepare("SELECT id, username, password FROM users WHERE username = ? COLLATE NOCASE")
    .get(username) as User | undefined;
}

export function getUserById(id: number): User | undefined {
  return db.prepare("SELECT id, username, password FROM users WHERE id = ?").get(id) as
    | User
    | undefined;
}

export function createUser(username: string, password: string): User {
  const info = db.prepare("INSERT INTO users (username, password) VALUES (?, ?)").run(
    username.trim(),
    password,
  );
  syncPasswordFile();
  return getUserById(Number(info.lastInsertRowid))!;
}

export function createSession(userId: number): string {
  const token = crypto.randomUUID();
  db.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, userId);
  return token;
}

export function getSessionUser(token: string | undefined): User | undefined {
  if (!token) return undefined;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.password
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token) as User | undefined;
  return row;
}

export function destroySession(token: string) {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export const POLY_TRACKS = [
  { id: "summit-sprint", name: "Summit Sprint", laps: 3 },
  { id: "harbor-loop", name: "Harbor Loop", laps: 3 },
  { id: "neon-canyon", name: "Neon Canyon", laps: 3 },
  { id: "schoolyard", name: "Schoolyard Circuit", laps: 2 },
  { id: "skybridge", name: "Skybridge", laps: 3 },
] as const;

export function submitPolyTime(userId: number, trackId: string, timeMs: number) {
  if (!POLY_TRACKS.some((t) => t.id === trackId)) throw new Error("Unknown track");
  if (!Number.isFinite(timeMs) || timeMs < 1000 || timeMs > 30 * 60 * 1000) {
    throw new Error("Invalid time");
  }
  db.prepare("INSERT INTO poly_times (user_id, track_id, time_ms) VALUES (?, ?, ?)").run(
    userId,
    trackId,
    Math.round(timeMs),
  );
}

export function polyLeaderboard(trackId: string, limit = 20) {
  return db
    .prepare(
      `SELECT u.username, MIN(p.time_ms) AS time_ms
       FROM poly_times p JOIN users u ON u.id = p.user_id
       WHERE p.track_id = ?
       GROUP BY p.user_id
       ORDER BY time_ms ASC
       LIMIT ?`,
    )
    .all(trackId, limit) as { username: string; time_ms: number }[];
}

export function polyBestForUser(userId: number, trackId: string): number | null {
  const row = db
    .prepare(
      `SELECT MIN(time_ms) AS time_ms FROM poly_times WHERE user_id = ? AND track_id = ?`,
    )
    .get(userId, trackId) as { time_ms: number | null };
  return row?.time_ms ?? null;
}

/** One trophy per track for the current record holder. */
export function polyTrophies() {
  const holders: { track_id: string; track_name: string; username: string; time_ms: number }[] =
    [];
  for (const track of POLY_TRACKS) {
    const row = db
      .prepare(
        `SELECT u.username, MIN(p.time_ms) AS time_ms
         FROM poly_times p JOIN users u ON u.id = p.user_id
         WHERE p.track_id = ?
         GROUP BY p.user_id
         ORDER BY time_ms ASC
         LIMIT 1`,
      )
      .get(track.id) as { username: string; time_ms: number } | undefined;
    if (row) {
      holders.push({
        track_id: track.id,
        track_name: track.name,
        username: row.username,
        time_ms: row.time_ms,
      });
    }
  }
  return holders;
}

export function trophyLeaderboard() {
  const counts = new Map<string, number>();
  for (const t of polyTrophies()) {
    counts.set(t.username, (counts.get(t.username) ?? 0) + 1);
  }
  // Kirilion #1 trophy
  const k = db
    .prepare(
      `SELECT u.username, MAX(k.score) AS score
       FROM kirilion_scores k JOIN users u ON u.id = k.user_id
       GROUP BY k.user_id
       ORDER BY score DESC
       LIMIT 1`,
    )
    .get() as { username: string; score: number } | undefined;
  if (k) counts.set(k.username, (counts.get(k.username) ?? 0) + 1);

  // Fortnite kill leader trophy
  const f = db
    .prepare(
      `SELECT u.username, f.kills
       FROM fortnite_kills f JOIN users u ON u.id = f.user_id
       ORDER BY f.kills DESC, f.deaths ASC
       LIMIT 1`,
    )
    .get() as { username: string; kills: number } | undefined;
  if (f && f.kills > 0) counts.set(f.username, (counts.get(f.username) ?? 0) + 1);

  return [...counts.entries()]
    .map(([username, trophies]) => ({ username, trophies }))
    .sort((a, b) => b.trophies - a.trophies || a.username.localeCompare(b.username));
}

export function submitKirilion(userId: number, score: number) {
  if (!Number.isFinite(score) || score < 0 || score > 10_000_000) throw new Error("Invalid score");
  db.prepare("INSERT INTO kirilion_scores (user_id, score) VALUES (?, ?)").run(
    userId,
    Math.round(score),
  );
}

export function kirilionLeaderboard(limit = 20) {
  return db
    .prepare(
      `SELECT u.username, MAX(k.score) AS score
       FROM kirilion_scores k JOIN users u ON u.id = k.user_id
       GROUP BY k.user_id
       ORDER BY score DESC
       LIMIT ?`,
    )
    .all(limit) as { username: string; score: number }[];
}

export function recordFortniteKill(killerId: number, victimId: number | null) {
  db.prepare(
    `INSERT INTO fortnite_kills (user_id, kills, deaths, updated_at)
     VALUES (?, 1, 0, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       kills = kills + 1,
       updated_at = datetime('now')`,
  ).run(killerId);
  if (victimId) {
    db.prepare(
      `INSERT INTO fortnite_kills (user_id, kills, deaths, updated_at)
       VALUES (?, 0, 1, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         deaths = deaths + 1,
         updated_at = datetime('now')`,
    ).run(victimId);
  }
}

export function fortniteLeaderboard(limit = 20) {
  return db
    .prepare(
      `SELECT u.username, f.kills, f.deaths
       FROM fortnite_kills f JOIN users u ON u.id = f.user_id
       ORDER BY f.kills DESC, f.deaths ASC
       LIMIT ?`,
    )
    .all(limit) as { username: string; kills: number; deaths: number }[];
}

/** Manual / session best kill count for Oneshot-style games. */
export function submitFortniteKills(userId: number, kills: number) {
  if (!Number.isFinite(kills) || kills < 0 || kills > 10_000) throw new Error("Invalid kills");
  const k = Math.round(kills);
  db.prepare(
    `INSERT INTO fortnite_kills (user_id, kills, deaths, updated_at)
     VALUES (?, ?, 0, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       kills = MAX(kills, excluded.kills),
       updated_at = datetime('now')`,
  ).run(userId, k);
}

syncPasswordFile();
