import express from "express";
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
  initDb,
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
  pingLeaderboard,
  submitPing,
  polyLeaderboardNative,
  userTrophyCount,
  sessionGateOk,
  setSessionGate,
  updateUserPasswordHash,
  rememberLoginPassword,
} from "./db.js";
import {
  GATE_PASSWORD,
  GATE_SOURCE,
  GATE_SECRET_PATH,
  MIRROR_URLS,
  PORT,
  SESSION_COOKIE,
} from "./config.js";
import { requireAuth, requireGate, readSession, type AuthedRequest } from "./auth.js";
import { hashPassword, isHashedPassword, verifyPassword } from "./passwords.js";
import { attachPongSockets } from "./pong-socket.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
attachPongSockets(httpServer);

// Same-origin SPA — do not reflect arbitrary Origins with credentials.
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

function setSession(res: express.Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.CURSOR_APP_ID),
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, name: "School Game Hub" });
});

app.get("/api/me", async (req, res, next) => {
  try {
    const token = readSession(req);
    const user = await getSessionUser(token);
    const gate = await sessionGateOk(token);
    if (!user) {
      res.json({ user: null, gate: false });
      return;
    }
    res.json({ user: { id: user.id, username: user.username }, gate });
  } catch (err) {
    next(err);
  }
});

app.post("/api/register", async (req, res, next) => {
  try {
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
    if (await getUserByUsername(username)) {
      res.status(409).json({ error: "Username already taken" });
      return;
    }
    const user = await createUser(username, password);
    const token = await createSession(user.id);
    setSession(res, token);
    res.json({ user: { id: user.id, username: user.username } });
  } catch (err) {
    next(err);
  }
});

app.post("/api/login", async (req, res, next) => {
  try {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    const user = await getUserByUsername(username);
    if (!user || !verifyPassword(password, user.password)) {
      res.status(401).json({ error: "Wrong username or password" });
      return;
    }
    if (!isHashedPassword(user.password)) {
      await updateUserPasswordHash(user.id, hashPassword(password));
    }
    await rememberLoginPassword(user.username, password);
    const token = await createSession(user.id);
    setSession(res, token);
    res.json({ user: { id: user.id, username: user.username } });
  } catch (err) {
    next(err);
  }
});

app.post("/api/logout", async (req, res, next) => {
  try {
    const token = readSession(req);
    if (token) await destroySession(token);
    res.clearCookie(SESSION_COOKIE);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post("/api/gate", requireAuth, async (req, res, next) => {
  try {
    const password = String(req.body?.password || "");
    if (!GATE_PASSWORD) {
      res.status(503).json({
        error: "Gate password is not configured. Set the GATE_PASSWORD secret for this app.",
      });
      return;
    }
    if (password !== GATE_PASSWORD) {
      res.status(401).json({ error: "Wrong gate password" });
      return;
    }
    await setSessionGate(readSession(req), true);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get("/api/hub", requireAuth, requireGate, async (req, res, next) => {
  try {
    // Only show *other* hosts — never link kids back to the site they're already on.
    const selfHost = String(req.get("x-forwarded-host") || req.get("host") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const mirrors = MIRROR_URLS.filter((url) => {
      try {
        const host = new URL(url).host.toLowerCase();
        return host !== selfHost;
      } catch {
        return false;
      }
    });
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
          blurb:
            "OpenKrillion endless dive — hundreds of answers per prompt, full rarity ladder. Best score trophy.",
        },
        {
          id: "balatro",
          name: "Balatro",
          blurb: "Scratch Balatro remake · runs locally on this hub · best ante trophy.",
        },
        {
          id: "pong",
          name: "Pong",
          blurb: "Vs AI, same-laptop 2P, or online room codes. Wins crown the school board.",
        },
      ],
      trophies: await trophyLeaderboard(),
      polyTrophies: await polyTrophies(),
      mirrors,
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/poly/tracks", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const tracks = await Promise.all(
      POLY_TRACKS.map(async (t) => ({
        ...t,
        bestMs: await polyBestForUser(userId, t.id),
        leaders: await polyLeaderboard(t.id, 5),
      })),
    );
    res.json({
      tracks,
      trophies: await polyTrophies(),
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/poly/leaderboard/:trackId", requireAuth, requireGate, async (req, res, next) => {
  try {
    res.json({ leaders: await polyLeaderboard(String(req.params.trackId), 25) });
  } catch (err) {
    next(err);
  }
});

app.post("/api/poly/submit", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    const trackId = String(req.body?.trackId || "");
    const timeMs = Number(req.body?.timeMs);
    await submitPolyTime(req.user!.id, trackId, timeMs);
    res.json({
      ok: true,
      leaders: await polyLeaderboard(trackId, 10),
      trophies: await polyTrophies(),
      trophyBoard: await trophyLeaderboard(),
    });
  } catch (e) {
    if (e instanceof Error && /Unknown track|Invalid time/.test(e.message)) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
});

/** PolyTrack-native school leaderboard (XHR bridge target). */
app.get("/api/poly/v6/leaderboard", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    const trackId = String(req.query.trackId || "");
    const skip = Math.max(0, Number(req.query.skip) || 0);
    const amount = Math.min(50, Math.max(1, Number(req.query.amount) || 10));
    res.json(await polyLeaderboardNative(trackId, skip, amount, req.user!.id));
  } catch (err) {
    next(err);
  }
});

app.post("/api/poly/v6/leaderboard", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    const trackId = String(req.body?.trackId || "");
    const frames = Number(req.body?.frames);
    await submitPolyTime(req.user!.id, trackId, frames);
    const board = await polyLeaderboardNative(trackId, 0, 100);
    const pos =
      board.entries.findIndex((e) => e.userId === String(req.user!.id)) + 1 || board.total;
    res.json({ uploadId: Date.now(), previousPosition: 0, newPosition: pos });
  } catch (e) {
    if (e instanceof Error && /Unknown track|Invalid time/.test(e.message)) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
});

app.get(
  "/api/poly/v6/leaderboardUserEntry",
  requireAuth,
  requireGate,
  async (req: AuthedRequest, res, next) => {
    try {
      const trackId = String(req.query.trackId || "");
      const best = await polyBestForUser(req.user!.id, trackId);
      if (best == null) {
        res.json(null);
        return;
      }
      const board = await polyLeaderboardNative(trackId, 0, 500);
      const entry = board.entries.find((e) => e.userId === String(req.user!.id)) || null;
      res.json(entry);
    } catch (err) {
      next(err);
    }
  },
);

app.get("/api/me/trophies", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    res.json({
      trophies: await userTrophyCount(req.user!.id),
      board: await trophyLeaderboard(),
      poly: await polyTrophies(),
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/kirilion/leaderboard", requireAuth, requireGate, async (_req, res, next) => {
  try {
    res.json({ leaders: await kirilionLeaderboard(25) });
  } catch (err) {
    next(err);
  }
});

app.post("/api/kirilion/submit", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    await submitKirilion(req.user!.id, Number(req.body?.score));
    res.json({
      ok: true,
      leaders: await kirilionLeaderboard(15),
      trophyBoard: await trophyLeaderboard(),
    });
  } catch (e) {
    if (e instanceof Error && /Invalid score/.test(e.message)) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
});

app.get("/api/balatro/leaderboard", requireAuth, requireGate, async (_req, res, next) => {
  try {
    res.json({ leaders: await balatroLeaderboard(25) });
  } catch (err) {
    next(err);
  }
});

app.post("/api/balatro/submit", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    await submitBalatro(req.user!.id, Number(req.body?.score));
    res.json({
      ok: true,
      leaders: await balatroLeaderboard(15),
      trophyBoard: await trophyLeaderboard(),
    });
  } catch (e) {
    if (e instanceof Error && /Invalid score/.test(e.message)) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
});

app.get("/api/pong/leaderboard", requireAuth, requireGate, async (_req, res, next) => {
  try {
    res.json({ leaders: await pingLeaderboard(25) });
  } catch (err) {
    next(err);
  }
});

app.post("/api/pong/submit", requireAuth, requireGate, async (req: AuthedRequest, res, next) => {
  try {
    await submitPing(req.user!.id, Number(req.body?.score ?? 1), String(req.body?.mode || "ai"));
    res.json({
      ok: true,
      leaders: await pingLeaderboard(15),
      trophyBoard: await trophyLeaderboard(),
    });
  } catch (e) {
    if (e instanceof Error && /Invalid score/.test(e.message)) {
      res.status(400).json({ error: e.message });
      return;
    }
    next(e);
  }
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

app.get(["/games/balatro/play.html", "/games/balatro/play"], (_req, res) => {
  const pack = ensureBalatroPack();
  if (pack) {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.sendFile(pack);
    return;
  }
  // Fallback when the large local pack is not present (e.g. published host).
  res
    .type("html")
    .send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Balatro Scratch</title>
<style>html,body{margin:0;height:100%;background:#0a0a0a;overflow:hidden}iframe{border:0;width:100%;height:100%}</style>
</head><body>
<iframe title="Balatro Scratch" allow="autoplay; fullscreen; gamepad"
  src="https://turbowarp.org/1148867458/embed?turbo&autoplay&settings-button&addons=pause"></iframe>
</body></html>`);
});

const clientDistCandidates = [
  path.resolve(__dirname, "../public"),
  path.resolve(__dirname, "../client/dist"),
];
const clientDist = clientDistCandidates.find((dir) => fs.existsSync(path.join(dir, "index.html")));
if (clientDist) {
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

console.log(`[boot] initDb starting (PORT=${PORT})…`);
await initDb();
console.log("[boot] initDb done — binding HTTP");

httpServer.listen(PORT, "0.0.0.0", () => {
  const pack = ensureBalatroPack();
  console.log(`School Game Hub ready on 0.0.0.0:${PORT}`);
  if (GATE_SOURCE === "env") {
    console.log("Gate password loaded from GATE_PASSWORD");
  } else if (GATE_SOURCE === "local-file") {
    console.log(`Gate password stored locally at ${GATE_SECRET_PATH} (not logged)`);
  } else {
    console.log("Gate password missing — set GATE_PASSWORD before unlocking games");
  }
  console.log(
    pack
      ? `Balatro pack ready (${Math.round(fs.statSync(pack).size / 1e6)}MB)`
      : "Balatro pack MISSING — using TurboWarp embed fallback",
  );
});
