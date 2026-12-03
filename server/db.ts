import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { hashPassword } from "./passwords.js";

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
    gate_ok INTEGER NOT NULL DEFAULT 0,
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

  CREATE TABLE IF NOT EXISTS balatro_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_poly_track_time ON poly_times(track_id, time_ms);
  CREATE INDEX IF NOT EXISTS idx_kirilion_score ON kirilion_scores(score DESC);
  CREATE INDEX IF NOT EXISTS idx_balatro_score ON balatro_scores(score DESC);
`);

try {
  db.exec("ALTER TABLE sessions ADD COLUMN gate_ok INTEGER NOT NULL DEFAULT 0");
} catch {
  /* column already exists */
}

const passwordsPath = path.join(dataDir, "passwords.txt");


export function syncPasswordFile() {
  // Usernames only — never write password material to disk.
  const rows = db
    .prepare("SELECT username, created_at FROM users ORDER BY username")
    .all() as { username: string; created_at: string }[];
  const header =
    "# School Hub account list (usernames only; passwords are hashed in SQLite)\n" +
    "# username | created_at\n";
  const body = rows.map((r) => `${r.username} | ${r.created_at}`).join("\n");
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
    hashPassword(password),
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

export function sessionGateOk(token: string | undefined): boolean {
  if (!token) return false;
  const row = db.prepare("SELECT gate_ok FROM sessions WHERE token = ?").get(token) as
    | { gate_ok: number }
    | undefined;
  return Boolean(row?.gate_ok);
}

export function setSessionGate(token: string | undefined, ok: boolean) {
  if (!token) return;
  db.prepare("UPDATE sessions SET gate_ok = ? WHERE token = ?").run(ok ? 1 : 0, token);
}

export function updateUserPasswordHash(userId: number, passwordHash: string) {
  db.prepare("UPDATE users SET password = ? WHERE id = ?").run(passwordHash, userId);
}

/** Official PolyTrack 0.6.3 track IDs (sha hashes from Kodub catalog). */
export const POLY_TRACKS = [
  { id: "5803f9e963625804e3de3246d043dc7dde847aa32e991f7f7326b0453f1fa038", name: "Summer 1", laps: 3 },
  { id: "7eac4fee1111152cfba4d3737410264ca0f22c7f5a2211e79f0099589b8b48c0", name: "Summer 2", laps: 3 },
  { id: "148826aa16ffaa23dbc453b32cff05e025ddbce1773fc7733cc13d218926515a", name: "Summer 3", laps: 3 },
  { id: "93c7363dfea7fb09ca1d23b72cad5df43a30841d41c8ff25fb544c85bb03c7ae", name: "Summer 4", laps: 3 },
  { id: "7603aaeffa1989a649dfaa8e1804bed4481b49df233e377687d0669899566e52", name: "Summer 5", laps: 3 },
  { id: "c117823cf6788e3247b9ee63a0c091c07352bbe352c650a7790dc6718148c2fa", name: "Summer 6", laps: 3 },
  { id: "e4bcaca3a583bb0eb62a700a69d14e89c852f0c5bf740fca76e0519ebdfc9ab1", name: "Summer 7", laps: 3 },
  { id: "7239b17057127936907a805b0caa5d8c6f6c97eca9bdabf1a5312dce479629b7", name: "Winter 1", laps: 3 },
  { id: "99864b635d1891d22e17eb9267527a07a92c49c0f02893729fa2ded90e3ca0f9", name: "Winter 2", laps: 3 },
  { id: "a5341fe706097cff2a3812a3fc0d87399254557328351ae8e5c882700fc1a196", name: "Winter 3", laps: 3 },
  { id: "7d134c939df80c676a258266201beedd3b93572d5603f3ff4339ff8679803715", name: "Winter 4", laps: 3 },
  { id: "2fe4bd46b0075cc25fc770ce50adbb68447cf493c999635bb272d231811dd264", name: "Winter 5", laps: 3 },
  { id: "c20b4ee3cd517ca6cae7e43f047548757287fbd08ba81b97892a3ef520159a34", name: "Desert 1", laps: 3 },
  { id: "88647ea04145fbbbb19b55f1590e038fb0378acb2571110f02cb545cc46b0d57", name: "Desert 2", laps: 3 },
  { id: "2806030c503abb41a1a26fa9a570888be14296172bb273798ef0ad87a108a2ec", name: "Desert 3", laps: 3 },
  { id: "4697ea67b18c3f49b30a3d8884602115536650bc5435c88e3732e64d21a72d33", name: "Desert 4", laps: 3 },
  { id: "e5d084e06db4ab71196fea44efeceb23c8561266a78669c324a38f92581fe2db", name: "Desert 5", laps: 3 },
] as const;

const TRACK_NAME = new Map(POLY_TRACKS.map((t) => [t.id, t.name]));

export function trackName(trackId: string) {
  return TRACK_NAME.get(trackId as (typeof POLY_TRACKS)[number]["id"]) || trackId.slice(0, 8);
}

export function submitPolyTime(userId: number, trackId: string, timeMs: number) {
  // Official catalog tracks or other PolyTrack sha256 ids only — blocks junk track spam.
  if (!/^[a-f0-9]{64}$/i.test(trackId)) throw new Error("Unknown track");
  if (!Number.isFinite(timeMs) || timeMs < 500 || timeMs > 30 * 60 * 1000) {
    throw new Error("Invalid time");
  }
  db.prepare("INSERT INTO poly_times (user_id, track_id, time_ms) VALUES (?, ?, ?)").run(
    userId,
    trackId,
    Math.round(timeMs),
  );
}

/** PolyTrack-compatible leaderboard payload. frames == milliseconds. */
export function polyLeaderboardNative(
  trackId: string,
  skip = 0,
  amount = 10,
  selfUserId?: number,
) {
  const all = db
    .prepare(
      `SELECT u.id AS user_id, u.username, MIN(p.time_ms) AS time_ms, MIN(p.id) AS entry_id
       FROM poly_times p JOIN users u ON u.id = p.user_id
       WHERE p.track_id = ?
       GROUP BY p.user_id
       ORDER BY time_ms ASC`,
    )
    .all(trackId) as {
    user_id: number;
    username: string;
    time_ms: number;
    entry_id: number;
  }[];
  const rows = all.slice(skip, skip + amount);
  // Default car style: 16 zero bytes, base64
  const carStyle = Buffer.alloc(16, 0).toString("base64");
  let userEntry: { position: number; frames: number; id: number } | null = null;
  if (selfUserId != null) {
    const idx = all.findIndex((r) => r.user_id === selfUserId);
    if (idx >= 0) {
      userEntry = {
        position: idx + 1,
        frames: all[idx].time_ms,
        id: all[idx].entry_id,
      };
    }
  }
  return {
    total: all.length,
    entries: rows.map((r) => ({
      id: r.entry_id,
      userId: String(r.user_id),
      nickname: r.username,
      frames: r.time_ms,
      time: new Date().toISOString(),
      carStyle,
      verifiedState: 1,
      countryCode: null,
    })),
    userEntry,
  };
}

export function userTrophyCount(userId: number) {
  const user = getUserById(userId);
  if (!user) return 0;
  const board = trophyLeaderboard();
  return board.find((b) => b.username.toLowerCase() === user.username.toLowerCase())?.trophies ?? 0;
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
  // Any track that has times can award a trophy (official + community)
  const trackIds = db
    .prepare(`SELECT DISTINCT track_id FROM poly_times`)
    .all() as { track_id: string }[];
  for (const { track_id } of trackIds) {
    const row = db
      .prepare(
        `SELECT u.username, MIN(p.time_ms) AS time_ms
         FROM poly_times p JOIN users u ON u.id = p.user_id
         WHERE p.track_id = ?
         GROUP BY p.user_id
         ORDER BY time_ms ASC
         LIMIT 1`,
      )
      .get(track_id) as { username: string; time_ms: number } | undefined;
    if (row) {
      holders.push({
        track_id,
        track_name: trackName(track_id),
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

  // Balatro best-ante trophy
  const b = db
    .prepare(
      `SELECT u.username, MAX(b.score) AS score
       FROM balatro_scores b JOIN users u ON u.id = b.user_id
       GROUP BY b.user_id
       ORDER BY score DESC
       LIMIT 1`,
    )
    .get() as { username: string; score: number } | undefined;
  if (b && b.score > 0) counts.set(b.username, (counts.get(b.username) ?? 0) + 1);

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

export function submitBalatro(userId: number, score: number) {
  if (!Number.isFinite(score) || score < 0 || score > 1_000_000_000) {
    throw new Error("Invalid score");
  }
  db.prepare("INSERT INTO balatro_scores (user_id, score) VALUES (?, ?)").run(
    userId,
    Math.round(score),
  );
}

export function balatroLeaderboard(limit = 20) {
  return db
    .prepare(
      `SELECT u.username, MAX(b.score) AS score
       FROM balatro_scores b JOIN users u ON u.id = b.user_id
       GROUP BY b.user_id
       ORDER BY score DESC
       LIMIT ?`,
    )
    .all(limit) as { username: string; score: number }[];
}

syncPasswordFile();
