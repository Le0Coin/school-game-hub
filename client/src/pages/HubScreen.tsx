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
};

const accents: Record<string, string> = {
  polytrack: "from-[#1f6f54] to-[#0f3d2e]",
  kirilion: "from-[#d95d39] to-[#9b2f1a]",
  balatro: "from-[#6c3483] to-[#2c1654]",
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

  return (
    <div className="min-h-screen px-5 py-8 pb-16">
      <header className="max-w-5xl mx-auto flex items-start justify-between gap-4">
        <div>
          <p className="display text-4xl sm:text-5xl text-[var(--moss-deep)]">
            School Game Hub
          </p>
          <p className="mt-2 text-[var(--moss)]">
            Hey {user?.username} — pick a game. Trophies stick to first place only.
          </p>
        </div>
        <button
          onClick={() => logout()}
          className="rounded-xl bg-white/70 border border-[var(--line)] px-4 py-2 text-sm font-semibold"
        >
          Sign out
        </button>
      </header>

      {error && (
        <p className="max-w-5xl mx-auto mt-6 text-[var(--coral)] font-semibold">{error}</p>
      )}

      <section className="max-w-5xl mx-auto mt-10 grid gap-4 sm:grid-cols-3">
        {(data?.games || []).map((g, i) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className={`anim-rise anim-delay-${i + 1} rounded-3xl p-5 text-white bg-gradient-to-br ${
              accents[g.id] || accents.polytrack
            } shadow-[var(--shadow)] hover:scale-[1.02] transition-transform`}
          >
            <p className="display text-2xl">{g.name}</p>
            <p className="mt-2 text-sm text-white/85 leading-snug">{g.blurb}</p>
            <p className="mt-6 text-xs font-bold uppercase tracking-wider text-[var(--amber)]">
              Play →
            </p>
          </a>
        ))}
      </section>

      <section className="max-w-5xl mx-auto mt-12 grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl bg-white/70 border border-[var(--line)] p-5">
          <h2 className="display text-2xl">Trophy board</h2>
          <p className="text-sm text-[var(--moss)] mb-4">
            1 trophy per Polytrack record + Krillion #1 + Balatro #1 (same rule).
          </p>
          <ul className="space-y-2">
            {(data?.trophies || []).length === 0 && (
              <li className="text-sm text-[var(--moss)]">No trophies yet — go set a record.</li>
            )}
            {(data?.trophies || []).map((t, i) => (
              <li
                key={t.username}
                className="flex justify-between rounded-xl bg-[var(--foam)] px-3 py-2 text-sm font-semibold"
              >
                <span>
                  {i === 0 ? "🏆 " : `#${i + 1} `}
                  {t.username}
                </span>
                <span>{t.trophies}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl bg-white/70 border border-[var(--line)] p-5">
          <h2 className="display text-2xl">Polytrack crowns</h2>
          <p className="text-sm text-[var(--moss)] mb-4">Current first-place holders.</p>
          <ul className="space-y-2">
            {(data?.polyTrophies || []).length === 0 && (
              <li className="text-sm text-[var(--moss)]">No track records yet.</li>
            )}
            {(data?.polyTrophies || []).map((t) => (
              <li
                key={t.track_id}
                className="flex justify-between gap-3 rounded-xl bg-[var(--foam)] px-3 py-2 text-sm"
              >
                <span className="font-semibold">{t.track_name}</span>
                <span className="text-[var(--moss-deep)]">{t.username}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
