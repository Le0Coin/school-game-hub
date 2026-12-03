#!/usr/bin/env node
/**
 * Host School Game Hub on your home laptop and share a hostname URL for school.
 * Never prints raw IPv4/IPv6 addresses — only https://hostname links.
 *
 * Usage (server must already be running on PORT, default 3847):
 *   npm run share
 *
 * Prefers: ngrok → cloudflared → localtunnel
 * School WiFi often blocks some tunnel domains — try another provider if one fails.
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const PORT = Number(process.env.PORT || 3847);
const IP_RE =
  /(?:\d{1,3}\.){3}\d{1,3}|\[?(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}\]?/gi;
const URL_RE = /https:\/\/[a-z0-9][-a-z0-9.]*[a-z0-9](?::\d+)?(?:\/[^\s"'<>]*)?/gi;

function scrub(text) {
  return String(text).replace(IP_RE, "[hidden]");
}

function pickHostUrls(text) {
  const found = String(text).match(URL_RE) || [];
  return [...new Set(found)].filter((u) => {
    try {
      const host = new URL(u).hostname;
      return host && !/^\d+\.\d+\.\d+\.\d+$/.test(host) && host !== "localhost";
    } catch {
      return false;
    }
  });
}

function announce(provider, url) {
  console.log("");
  console.log(`=== Share this with school (${provider}) — hostname only ===`);
  console.log(url.replace(/\/$/, ""));
  console.log("==========================================================");
  console.log("Friends never need your home IP. Keep this laptop awake.");
  console.log("");
}

async function healthOk() {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

function which(cmd) {
  return new Promise((resolve) => {
    const win = process.platform === "win32";
    const child = spawn(win ? "where" : "command", win ? [cmd] : ["-v", cmd], {
      stdio: ["ignore", "pipe", "ignore"],
      shell: win,
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.on("close", (code) => {
      if (code !== 0) return resolve("");
      const first = String(out)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find(Boolean);
      resolve(first || "");
    });
  });
}

function attachScrubbedLogs(child) {
  const handle = (buf) => process.stderr.write(scrub(buf.toString()));
  child.stdout.on("data", handle);
  child.stderr.on("data", handle);
}

function waitForUrl(child, { timeoutMs, filter }) {
  return new Promise((resolve) => {
    let settled = false;
    const seen = new Set();

    const finish = (url) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(url || null);
    };

    const onChunk = (buf) => {
      for (const u of pickHostUrls(buf.toString())) {
        if (filter && !filter(u)) continue;
        if (seen.has(u)) continue;
        seen.add(u);
        finish(u);
        return;
      }
    };

    child.stdout.on("data", onChunk);
    child.stderr.on("data", onChunk);
    child.on("exit", () => finish(null));

    const timer = setTimeout(() => finish(null), timeoutMs);
  });
}

async function startNgrok() {
  const bin = await which("ngrok");
  if (!bin) return null;
  console.log("Starting ngrok tunnel…");
  const child = spawn(bin, ["http", String(PORT), "--log", "stdout", "--log-format", "logfmt"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  attachScrubbedLogs(child);

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) return null;
    try {
      const res = await fetch("http://127.0.0.1:4040/api/tunnels");
      if (res.ok) {
        const data = await res.json();
        for (const t of data.tunnels || []) {
          const u = String(t.public_url || "");
          if (u.startsWith("https://")) {
            announce("ngrok", u);
            return child;
          }
        }
      }
    } catch {
      /* api not ready */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  try {
    child.kill("SIGTERM");
  } catch {
    /* ignore */
  }
  return null;
}

async function startCloudflared() {
  const bin = await which("cloudflared");
  if (!bin) return null;
  console.log("Starting Cloudflare quick tunnel…");
  const child = spawn(bin, ["tunnel", "--url", `http://127.0.0.1:${PORT}`], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  attachScrubbedLogs(child);
  const url = await waitForUrl(child, {
    timeoutMs: 25000,
    filter: (u) => u.includes("trycloudflare.com") || u.includes("cfargotunnel.com"),
  });
  if (!url) {
    try {
      child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    return null;
  }
  announce("cloudflare", url);
  return child;
}

async function startLocaltunnel() {
  console.log("Starting localtunnel…");
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const child = spawn(npx, ["--yes", "localtunnel", "--port", String(PORT)], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  attachScrubbedLogs(child);
  const url = await waitForUrl(child, {
    timeoutMs: 30000,
    filter: (u) => u.includes("loca.lt") || u.includes("localtunnel.me"),
  });
  if (!url) {
    try {
      child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    return null;
  }
  announce("localtunnel", url);
  return child;
}

async function main() {
  console.log("School Game Hub — share from home (hostname links only)");
  if (!(await healthOk())) {
    console.error(`Hub is not running on port ${PORT}.`);
    console.error("In another terminal: npm run build && npm start");
    console.error("Then run: npm run share");
    process.exit(1);
  }

  console.log(`Hub is up on local port ${PORT}. Opening a public hostname tunnel…`);
  console.log("If school WiFi blocks one provider, Ctrl+C and retry with:");
  console.log("  SHARE_PROVIDER=ngrok|cloudflare|localtunnel npm run share");
  console.log("");

  const prefer = String(process.env.SHARE_PROVIDER || "auto").toLowerCase();
  const starters =
    prefer === "ngrok"
      ? [startNgrok, startCloudflared, startLocaltunnel]
      : prefer === "cloudflare"
        ? [startCloudflared, startNgrok, startLocaltunnel]
        : prefer === "localtunnel"
          ? [startLocaltunnel, startNgrok, startCloudflared]
          : [startNgrok, startCloudflared, startLocaltunnel];

  let child = null;
  for (const start of starters) {
    child = await start();
    if (child) break;
  }

  if (!child) {
    console.error("No tunnel started.");
    console.error("On your home laptop, install one of these and retry:");
    console.error("  • ngrok — https://ngrok.com/download  (different domain; often works when Cloudflare is blocked)");
    console.error("  • cloudflared — used by npm run tunnel");
    console.error("  • Tailscale Funnel — https://tailscale.com/download");
    console.error("      tailscale funnel --bg 3847");
    console.error("      → share the https://….ts.net link (no home IP in the URL)");
    process.exit(1);
  }

  console.log("Tunnel running. Leave this window open while friends play.");
  console.log("Press Ctrl+C to stop sharing.");

  const shutdown = () => {
    try {
      child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  createInterface({ input: process.stdin, output: process.stdout });
}

main().catch((err) => {
  console.error(scrub(err?.stack || err));
  process.exit(1);
});
