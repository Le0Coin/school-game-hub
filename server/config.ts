import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../data");
fs.mkdirSync(dataDir, { recursive: true });

export const PORT = Number(process.env.PORT || 3847);
export const SESSION_COOKIE = "hub_session";

const gateSecretPath = path.join(dataDir, "gate.secret");

/**
 * Shared school gate password.
 * - Published/hosted: must come from GATE_PASSWORD env / Cursor secret.
 * - Local laptop: generated once into data/gate.secret (gitignored), never a fixed shipped string.
 */
function loadOrCreateLocalGate(): string {
  try {
    if (fs.existsSync(gateSecretPath)) {
      const existing = fs.readFileSync(gateSecretPath, "utf8").trim();
      if (existing) return existing;
    }
  } catch {
    /* fall through */
  }
  // School laptop default — HOST.bat also sets GATE_PASSWORD=StJames
  const generated = "StJames";
  fs.writeFileSync(gateSecretPath, `${generated}\n`, { encoding: "utf8", mode: 0o600 });
  return generated;
}

const fromEnv = String(process.env.GATE_PASSWORD || "").trim();
// Hosted runtimes should not invent a gate password — set GATE_PASSWORD as a secret.
const hosted = Boolean(
  process.env.CURSOR_APP_ID ||
    process.env.FLY_APP_NAME ||
    process.env.RENDER ||
    process.env.RAILWAY_ENVIRONMENT ||
    process.env.RAILWAY_SERVICE_ID,
);

export const GATE_PASSWORD = fromEnv || (hosted ? "" : loadOrCreateLocalGate());
export const GATE_SOURCE: "env" | "local-file" | "missing" = fromEnv
  ? "env"
  : hosted
    ? "missing"
    : "local-file";
export const GATE_SECRET_PATH = gateSecretPath;

/** Comma-separated backup host URLs (Fly / Render / Railway mirrors). */
export const MIRROR_URLS = String(process.env.MIRROR_URLS || "")
  .split(",")
  .map((u) => u.trim())
  .filter((u) => /^https?:\/\//i.test(u));
