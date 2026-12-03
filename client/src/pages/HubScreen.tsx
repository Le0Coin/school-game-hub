import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

type HubData = {
  games: { id: string; name: string; blurb: string }[];
  trophies: { username: string; trophies: number }[];
  polyTrophies: {
    track_id: string;
    track_name: string;
    username: string;
    time_ms: number;
  }[];
  mirrors?: string[];
};

function mirrorLabel(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("fly.dev")) return "Fly";
    if (host.includes("onrender.com") || host.includes("render.com")) return "Render";
    if (host.includes("railway.app") || host.includes("up.railway.app")) return "Railway";
    return host;
  } catch {
    return url;
  }
}

const gameMeta: Record<
  string,
  { accent: string; tag: string; hint: string }
> = {
  polytrack: {
    accent: "#c8f542",
    tag: "RACE",
    hint: "Build. Drift. Own the school board.",
  },
  kirilion: {
    accent: "#3de0ff",
    tag: "DIVE",
    hint: "Hundreds of answers. Rarer sinks deeper.",
  },
  balatro: {
    accent: "#ff4d6d",
    tag: "ANTE",
    hint: "Scratch remake. Best ante takes the trophy.",
  },
  pong: {
    accent: "#c8f542",
    tag: "PONG",
    hint: "Vs AI, same laptop, or online rooms · touch or keyboard.",
  },
};

export function HubScreen() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<HubData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<HubData>("/api/hub")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  const games = data?.games || [];

  return (
    <div className="min-h-screen hub-lanes relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[420px] rounded-full blur-3xl opacity-40 anim-drift"
        style={{
          background:
            "radial-gradient(circle, rgba(200,245,66,0.35), transparent 65%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-8%] left-[-8%] h-[360px] w-[360px] rounded-full blur-3xl opacity-35 anim-drift"
        style={{
          background:
            "radial-gradient(circle, rgba(61,224,255,0.28), transparent 65%)",
          animationDelay: "1.2s",
        }}
      />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 pt-6 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--lane)] anim-dot" />
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--ink-dim)]">
            Live · {user?.username}
          </p>
        </div>
        <button
          onClick={() => logout()}
          className="border border-[var(--line)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-dim)] transition hover:border-[var(--lane)] hover:text-[var(--lane)]"
        >
          Sign out
        </button>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
        <section className="min-h-[58vh] flex flex-col justify-center">
          <p className="anim-lane text-sm font-semibold uppercase tracking-[0.28em] text-[var(--lane)]">
            After-school arcade
          </p>
          <h1 className="display anim-rise mt-4 max-w-4xl text-[clamp(3.4rem,12vw,7.5rem)] text-white">
            SCHOOL
            <br />
            GAME HUB
          </h1>
          <p className="anim-rise anim-delay-1 mt-5 max-w-xl text-lg text-[var(--ink-dim)] sm:text-xl">
            Four games. One trophy wall. Beat the board, keep the crown.
          </p>
          <div className="anim-rise anim-delay-2 mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#play"
              className="inline-flex items-center gap-2 bg-[var(--lane)] px-5 py-3 text-sm font-bold uppercase tracking-wider text-[#0a1208]"
            >
              Pick a game
              <span aria-hidden>↓</span>
            </a>
            <p className="text-sm text-[var(--ink-dim)]">
              First place only earns trophies.
            </p>
          </div>
          {(data?.mirrors || []).length > 0 && (
            <div className="anim-rise anim-delay-2 mt-6 max-w-xl border-t border-[var(--line)] pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--lane)]">
                Other hubs (if this site is blocked)
              </p>
              <p className="mt-1 text-sm text-[var(--ink-dim)]">
                Same login and scores on every host — open a backup link and keep playing.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {(data?.mirrors || []).map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-[var(--line)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--cyan)] transition hover:border-[var(--cyan)] hover:bg-[rgba(61,224,255,0.08)]"
                  >
                    {mirrorLabel(url)} · open ↗
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>

        {error && (
          <p className="mb-6 font-semibold text-[var(--coral)]">{error}</p>
        )}

        <section id="play" className="anim-rise anim-delay-3 mt-4">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="display text-3xl text-white sm:text-4xl">Play</h2>
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--ink-dim)]">
              {games.length || 3} open
            </p>
          </div>

          <div className="flex flex-col">
            {games.map((g, i) => {
              const meta = gameMeta[g.id] || gameMeta.polytrack;
              return (
                <a
                  key={g.id}
                  href={`#${g.id}`}
                  className={`game-strip anim-rise anim-delay-${i + 1} px-4 py-7 sm:px-6 sm:py-9`}
                  style={{ ["--accent" as string]: meta.accent }}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p
                        className="text-xs font-bold uppercase tracking-[0.24em]"
                        style={{ color: meta.accent }}
                      >
                        {meta.tag}
                      </p>
                      <p className="display mt-2 text-4xl text-white sm:text-5xl">
                        {g.name}
                      </p>
                      <p className="mt-2 max-w-xl text-[var(--ink-dim)]">
                        {meta.hint}
                      </p>
                    </div>
                    <span
                      className="inline-flex w-fit items-center gap-2 border px-4 py-2 text-xs font-bold uppercase tracking-[0.18em]"
                      style={{ borderColor: meta.accent, color: meta.accent }}
                    >
                      Enter →
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        <section className="anim-rise anim-delay-4 mt-16 grid gap-12 md:grid-cols-2">
          <div>
            <h2 className="display text-3xl text-white">Trophy wall</h2>
            <p className="mt-2 text-sm text-[var(--ink-dim)]">
              Polytrack crowns + Krillion #1 + Balatro #1 + Pong #1.
            </p>
            <div className="mt-5">
              {(data?.trophies || []).length === 0 && (
                <p className="text-sm text-[var(--ink-dim)]">
                  No trophies yet — go set a record.
                </p>
              )}
              {(data?.trophies || []).map((t, i) => (
                <div key={t.username} className="trophy-row">
                  <span>
                    <span className="text-[var(--amber)]">
                      {i === 0 ? "★" : `#${i + 1}`}
                    </span>{" "}
                    {t.username}
                  </span>
                  <span className="font-semibold text-[var(--lane)]">
                    {t.trophies}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="display text-3xl text-white">Track crowns</h2>
            <p className="mt-2 text-sm text-[var(--ink-dim)]">
              Current Polytrack first-place holders.
            </p>
            <div className="mt-5">
              {(data?.polyTrophies || []).length === 0 && (
                <p className="text-sm text-[var(--ink-dim)]">No track records yet.</p>
              )}
              {(data?.polyTrophies || []).map((t) => (
                <div key={t.track_id} className="trophy-row">
                  <span className="font-semibold">{t.track_name}</span>
                  <span className="text-[var(--cyan)]">{t.username}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
