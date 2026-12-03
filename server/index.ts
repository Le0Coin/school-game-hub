import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { createServer } from "http";
import { fileURLToPath } from "url";
import {
  createSession,
  createUser,
  destroySession,
  getSessionUser,
  getUserByUsername,
  POLY_TRACKS,
  polyLeaderboard,
  polyBestForUser,
  polyTrophies,
  trophyLeaderboard,
  submitPolyTime,
  submitKirilion,
  kirilionLeaderboard,
  balatroLeaderboard,
  submitBalatro,
  syncPasswordFile,
  polyLeaderboardNative,
  userTrophyCount,
} from "./db.js";
import { GATE_PASSWORD, PORT, SESSION_COOKIE } from "./config.js";
import { requireAuth, requireGate, readSession, type AuthedRequest } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

function setSession(res: express.Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, name: "School Game Hub" });
});

app.get("/api/me", (req, res) => {
  const user = getSessionUser(readSession(req));
  const gate = req.cookies?.hub_gate === "1";
  if (!user) {
    res.json({ user: null, gate });
    return;
  }
  res.json({ user: { id: user.id, username: user.username }, gate });
});

app.post("/api/register", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (username.length < 2 || username.length > 20) {
    res.status(400).json({ error: "Username must be 2–20 characters" });
    return;
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    res.status(400).json({ error: "Letters, numbers, underscore only" });
    return;
  }
  if (password.length < 3 || password.length > 64) {
    res.status(400).json({ error: "Password must be 3–64 characters" });
    return;
  }
  if (getUserByUsername(username)) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }
  try {
    const user = createUser(username, password);
    const token = createSession(user.id);
    setSession(res, token);
    res.json({ user: { id: user.id, username: user.username } });
  } catch {
    res.status(500).json({ error: "Could not create account" });
  }
});

app.post("/api/login", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const user = getUserByUsername(username);
  if (!user || user.password !== password) {
    res.status(401).json({ error: "Wrong username or password" });
    return;
  }
  const token = createSession(user.id);
  setSession(res, token);
  res.json({ user: { id: user.id, username: user.username } });
});

app.post("/api/logout", (req, res) => {
  const token = readSession(req);
  if (token) destroySession(token);
  res.clearCookie(SESSION_COOKIE);
  res.clearCookie("hub_gate");
  res.json({ ok: true });
});

app.post("/api/gate", requireAuth, (req, res) => {
  const password = String(req.body?.password || "");
  if (password !== GATE_PASSWORD) {
    res.status(401).json({ error: "Wrong gate password" });
    return;
  }
  res.cookie("hub_gate", "1", {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 12,
  });
  res.json({ ok: true });
});

app.get("/api/hub", requireAuth, requireGate, (_req, res) => {
  res.json({
    games: [
      {
        id: "polytrack",
        name: "Polytrack",
        blurb: "Unofficial Kodub PolyTrack reupload. Race, editor, school board.",
      },
      {
        id: "kirilion",
        name: "Krillion",
        blurb: "OpenKrillion endless dive — hundreds of answers per prompt, full rarity ladder. Best score trophy.",
      },
      {
        id: "balatro",
        name: "Balatro",
        blurb: "Scratch Balatro remake · runs locally on this hub · best ante trophy.",
      },
    ],
    trophies: trophyLeaderboard(),
    polyTrophies: polyTrophies(),
  });
});

app.get("/api/poly/tracks", requireAuth, requireGate, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  res.json({
    tracks: POLY_TRACKS.map((t) => ({
      ...t,
      bestMs: polyBestForUser(userId, t.id),
      leaders: polyLeaderboard(t.id, 5),
    })),
    trophies: polyTrophies(),
  });
});

app.get("/api/poly/leaderboard/:trackId", requireAuth, requireGate, (req, res) => {
  res.json({ leaders: polyLeaderboard(String(req.params.trackId), 25) });
});

app.post("/api/poly/submit", requireAuth, requireGate, (req: AuthedRequest, res) => {
  try {
    const trackId = String(req.body?.trackId || "");
    const timeMs = Number(req.body?.timeMs);
    submitPolyTime(req.user!.id, trackId, timeMs);
    res.json({
      ok: true,
      leaders: polyLeaderboard(trackId, 10),
      trophies: polyTrophies(),
      trophyBoard: trophyLeaderboard(),
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : "Bad submit" });
  }
});

/** PolyTrack-native school leaderboard (XHR bridge target). */
app.get("/api/poly/v6/leaderboard", requireAuth, requireGate, (req: AuthedRequest, res) => {
  const trackId = String(req.query.trackId || "");
  const skip = Math.max(0, Number(req.query.skip) || 0);
  const amount = Math.min(50, Math.max(1, Number(req.query.amount) || 10));
  res.json(polyLeaderboardNative(trackId, skip, amount, req.user!.id));
});

app.post("/api/poly/v6/leaderboard", requireAuth, requireGate, (req: AuthedRequest, res) => {
  try {
    const trackId = String(req.body?.trackId || "");
    const frames = Number(req.body?.frames);
    // frames are milliseconds in PolyTrack 0.6
    submitPolyTime(req.user!.id, trackId, frames);
    const board = polyLeaderboardNative(trackId, 0, 100);
    const pos =
      board.entries.findIndex((e) => e.userId === String(req.user!.id)) + 1 || board.total;
    res.json({ uploadId: Date.now(), previousPosition: 0, newPosition: pos });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : "Bad submit" });
  }
});

app.get("/api/poly/v6/leaderboardUserEntry", requireAuth, requireGate, (req: AuthedRequest, res) => {
  const trackId = String(req.query.trackId || "");
  const best = polyBestForUser(req.user!.id, trackId);
  if (best == null) {
    res.json(null);
    return;
  }
  const board = polyLeaderboardNative(trackId, 0, 500);
  const entry = board.entries.find((e) => e.userId === String(req.user!.id)) || null;
  res.json(entry);
});

app.get("/api/me/trophies", requireAuth, requireGate, (req: AuthedRequest, res) => {
  res.json({
    trophies: userTrophyCount(req.user!.id),
    board: trophyLeaderboard(),
    poly: polyTrophies(),
  });
});

app.get("/api/kirilion/leaderboard", requireAuth, requireGate, (_req, res) => {
  res.json({ leaders: kirilionLeaderboard(25) });
});

app.post("/api/kirilion/submit", requireAuth, requireGate, (req: AuthedRequest, res) => {
  try {
    submitKirilion(req.user!.id, Number(req.body?.score));
    res.json({
      ok: true,
      leaders: kirilionLeaderboard(15),
      trophyBoard: trophyLeaderboard(),
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : "Bad submit" });
  }
});

app.get("/api/balatro/leaderboard", requireAuth, requireGate, (_req, res) => {
  res.json({ leaders: balatroLeaderboard(25) });
});

app.post("/api/balatro/submit", requireAuth, requireGate, (req: AuthedRequest, res) => {
  try {
    submitBalatro(req.user!.id, Number(req.body?.score));
    res.json({
      ok: true,
      leaders: balatroLeaderboard(15),
      trophyBoard: trophyLeaderboard(),
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : "Bad submit" });
  }
});

app.get("/api/session-token", requireAuth, requireGate, (req, res) => {
  res.json({ token: readSession(req) });
});

const repoRoot = path.resolve(__dirname, "..");
const balatroPack = path.join(repoRoot, "data/balatro/play.html");
const balatroPackCandidates = [
  balatroPack,
  "/tmp/scratch-balatro/packed.html",
  path.join(repoRoot, "client/public/games/balatro/play.html"),
];

function ensureBalatroPack(): string | null {
  for (const candidate of balatroPackCandidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 1_000_000) {
      if (candidate !== balatroPack) {
        fs.mkdirSync(path.dirname(balatroPack), { recursive: true });
        fs.copyFileSync(candidate, balatroPack);
      }
      return balatroPack;
    }
  }
  return fs.existsSync(balatroPack) ? balatroPack : null;
}

app.get(["/games/balatro/play.html", "/games/balatro/play"], (req, res) => {
  const pack = ensureBalatroPack();
  if (!pack) {
    res
      .status(503)
      .type("html")
      .send(
        `<!doctype html><meta charset="utf-8"><title>Balatro packing</title>
         <body style="margin:0;background:#0a0a0a;color:#fff;font:16px system-ui;padding:2rem">
         <p>Local Balatro Scratch pack is missing on this machine.</p>
         <p>Ask the hub host to place <code>data/balatro/play.html</code> (TurboWarp pack of Scratch project 1208252788).</p>
         </body>`,
      );
    return;
  }
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.sendFile(pack);
});

const clientDist = path.resolve(__dirname, "../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) return next();
    // Don't SPA-fallback missing game assets (wasm/js/etc.)
    if (req.path.startsWith("/games/") && path.extname(req.path)) {
      res.status(404).send("Not found");
      return;
    }
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

httpServer.listen(PORT, "0.0.0.0", () => {
  syncPasswordFile();
  const pack = ensureBalatroPack();
  console.log(`School Game Hub on http://0.0.0.0:${PORT}`);
  console.log(`Gate password: ${GATE_PASSWORD}`);
  console.log(pack ? `Balatro pack ready (${Math.round(fs.statSync(pack).size / 1e6)}MB)` : "Balatro pack MISSING");
});
