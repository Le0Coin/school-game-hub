import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { hashPassword } from "./passwords.js";
import { ensureDb, sql, sqlOne } from "./sql.js";
import { ensureAccountBookFolder, rememberPlainAccount } from "./account-book.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../data");
fs.mkdirSync(dataDir, { recursive: true });
const passwordsPath = path.join(dataDir, "passwords.txt");

export type User = { id: number; username: string; password: string };

export async function initDb() {
  await ensureDb();
  ensureAccountBookFolder();
  await syncPasswordFile();
}

export async function syncPasswordFile() {
  if (process.env.CURSOR_APP_ID) return;
  const rows = await sql<{ username: string; created_at: string }>(
    "SELECT username, created_at::text AS created_at FROM users ORDER BY username",
  );
  const header =
    "# School Hub account list (usernames only; passwords are hashed in the database)\n" +
    "# username | created_at\n";
  const body = rows.map((r) => `${r.username} | ${r.created_at}`).join("\n");
  fs.writeFileSync(passwordsPath, header + body + (rows.length ? "\n" : ""), "utf8");
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  return sqlOne<User>(
    "SELECT id, username, password FROM users WHERE LOWER(username) = LOWER($1)",
    [username],
  );
}

export async function getUserById(id: number): Promise<User | undefined> {
  return sqlOne<User>("SELECT id, username, password FROM users WHERE id = $1", [id]);
}

export async function createUser(username: string, password: string): Promise<User> {
  const row = await sqlOne<User>(
    `INSERT INTO users (username, password)
     VALUES ($1, $2)
     RETURNING id, username, password`,
    [username.trim(), hashPassword(password)],
  );
  rememberPlainAccount(username.trim(), password);
  await syncPasswordFile();
  return row!;
}

export async function createSession(userId: number): Promise<string> {
  const token = crypto.randomUUID();
  await sql("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, userId]);
  return token;
}

export async function getSessionUser(token: string | undefined): Promise<User | undefined> {
  if (!token) return undefined;
  return sqlOne<User>(
    `SELECT u.id, u.username, u.password
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1`,
    [token],
  );
}

export async function destroySession(token: string) {
  await sql("DELETE FROM sessions WHERE token = $1", [token]);
}

export async function sessionGateOk(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const row = await sqlOne<{ gate_ok: boolean }>(
    "SELECT gate_ok FROM sessions WHERE token = $1",
    [token],
  );
  return Boolean(row?.gate_ok);
}

export async function setSessionGate(token: string | undefined, ok: boolean) {
  if (!token) return;
  await sql("UPDATE sessions SET gate_ok = $1 WHERE token = $2", [ok, token]);
}

export async function updateUserPasswordHash(userId: number, passwordHash: string) {
  await sql("UPDATE users SET password = $1 WHERE id = $2", [passwordHash, userId]);
}

export async function rememberLoginPassword(username: string, password: string) {
  rememberPlainAccount(username, password);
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

export async function submitPolyTime(userId: number, trackId: string, timeMs: number) {
  if (!/^[a-f0-9]{64}$/i.test(trackId)) throw new Error("Unknown track");
  if (!Number.isFinite(timeMs) || timeMs < 500 || timeMs > 30 * 60 * 1000) {
    throw new Error("Invalid time");
  }
  await sql("INSERT INTO poly_times (user_id, track_id, time_ms) VALUES ($1, $2, $3)", [
    userId,
    trackId,
    Math.round(timeMs),
  ]);
}

/** PolyTrack-compatible leaderboard payload. frames == milliseconds. */
export async function polyLeaderboardNative(
  trackId: string,
  skip = 0,
  amount = 10,
  selfUserId?: number,
) {
  const all = await sql<{
    user_id: number;
    username: string;
    time_ms: number;
    entry_id: number;
  }>(
    `SELECT u.id AS user_id, u.username, MIN(p.time_ms)::int AS time_ms, MIN(p.id)::int AS entry_id
     FROM poly_times p JOIN users u ON u.id = p.user_id
     WHERE p.track_id = $1
     GROUP BY u.id, u.username
     ORDER BY time_ms ASC`,
    [trackId],
  );
  const rows = all.slice(skip, skip + amount);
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

export async function userTrophyCount(userId: number) {
  const user = await getUserById(userId);
  if (!user) return 0;
  const board = await trophyLeaderboard();
  return board.find((b) => b.username.toLowerCase() === user.username.toLowerCase())?.trophies ?? 0;
}

export async function polyLeaderboard(trackId: string, limit = 20) {
  return sql<{ username: string; time_ms: number }>(
    `SELECT u.username, MIN(p.time_ms)::int AS time_ms
     FROM poly_times p JOIN users u ON u.id = p.user_id
     WHERE p.track_id = $1
     GROUP BY u.id, u.username
     ORDER BY time_ms ASC
     LIMIT $2`,
    [trackId, limit],
  );
}

export async function polyBestForUser(userId: number, trackId: string): Promise<number | null> {
  const row = await sqlOne<{ time_ms: number | null }>(
    `SELECT MIN(time_ms)::int AS time_ms FROM poly_times WHERE user_id = $1 AND track_id = $2`,
    [userId, trackId],
  );
  return row?.time_ms ?? null;
}

/** One trophy per track for the current record holder. */
export async function polyTrophies() {
  const holders: { track_id: string; track_name: string; username: string; time_ms: number }[] =
    [];
  const trackIds = await sql<{ track_id: string }>(`SELECT DISTINCT track_id FROM poly_times`);
  for (const { track_id } of trackIds) {
    const row = await sqlOne<{ username: string; time_ms: number }>(
      `SELECT u.username, MIN(p.time_ms)::int AS time_ms
       FROM poly_times p JOIN users u ON u.id = p.user_id
       WHERE p.track_id = $1
       GROUP BY u.id, u.username
       ORDER BY time_ms ASC
       LIMIT 1`,
      [track_id],
    );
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

export async function trophyLeaderboard() {
  const counts = new Map<string, number>();
  for (const t of await polyTrophies()) {
    counts.set(t.username, (counts.get(t.username) ?? 0) + 1);
  }

  const k = await sqlOne<{ username: string; score: number }>(
    `SELECT u.username, MAX(k.score)::int AS score
     FROM kirilion_scores k JOIN users u ON u.id = k.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT 1`,
  );
  if (k) counts.set(k.username, (counts.get(k.username) ?? 0) + 1);

  const b = await sqlOne<{ username: string; score: number }>(
    `SELECT u.username, MAX(b.score)::int AS score
     FROM balatro_scores b JOIN users u ON u.id = b.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT 1`,
  );
  if (b && b.score > 0) counts.set(b.username, (counts.get(b.username) ?? 0) + 1);

  const p = await sqlOne<{ username: string; score: number }>(
    `SELECT u.username, COUNT(*)::int AS score
     FROM ping_scores p JOIN users u ON u.id = p.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT 1`,
  );
  if (p && p.score > 0) counts.set(p.username, (counts.get(p.username) ?? 0) + 1);

  return [...counts.entries()]
    .map(([username, trophies]) => ({ username, trophies }))
    .sort((a, b) => b.trophies - a.trophies || a.username.localeCompare(b.username));
}

export async function submitKirilion(userId: number, score: number) {
  if (!Number.isFinite(score) || score < 0 || score > 10_000_000) throw new Error("Invalid score");
  await sql("INSERT INTO kirilion_scores (user_id, score) VALUES ($1, $2)", [
    userId,
    Math.round(score),
  ]);
}

export async function kirilionLeaderboard(limit = 20) {
  return sql<{ username: string; score: number }>(
    `SELECT u.username, MAX(k.score)::int AS score
     FROM kirilion_scores k JOIN users u ON u.id = k.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT $1`,
    [limit],
  );
}

export async function submitBalatro(userId: number, score: number) {
  if (!Number.isFinite(score) || score < 0 || score > 1_000_000_000) {
    throw new Error("Invalid score");
  }
  await sql("INSERT INTO balatro_scores (user_id, score) VALUES ($1, $2)", [
    userId,
    Math.round(score),
  ]);
}

export async function balatroLeaderboard(limit = 20) {
  return sql<{ username: string; score: number }>(
    `SELECT u.username, MAX(b.score)::int AS score
     FROM balatro_scores b JOIN users u ON u.id = b.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT $1`,
    [limit],
  );
}

export async function submitPing(userId: number, score: number, mode: string) {
  if (!Number.isFinite(score) || score < 1 || score > 100) throw new Error("Invalid score");
  const m = ["ai", "local", "online"].includes(mode) ? mode : "ai";
  await sql("INSERT INTO ping_scores (user_id, score, mode) VALUES ($1, $2, $3)", [
    userId,
    Math.round(score),
    m,
  ]);
}

export async function pingLeaderboard(limit = 20) {
  return sql<{ username: string; score: number }>(
    `SELECT u.username, COUNT(*)::int AS score
     FROM ping_scores p JOIN users u ON u.id = p.user_id
     GROUP BY u.id, u.username
     ORDER BY score DESC
     LIMIT $1`,
    [limit],
  );
}
