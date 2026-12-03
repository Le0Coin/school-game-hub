import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { TrophyBadge } from "../../components/TrophyBadge";
import { api } from "../../lib/api";

type Leader = { username: string; score: number };

function formatAnte(score: number) {
  const ante = Math.floor(Number(score) / 10000) || Number(score);
  return `A${ante}`;
}

export function BalatroPage() {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [ante, setAnte] = useState("");
  const [status, setStatus] = useState("");
  const [packOk, setPackOk] = useState(true);

  async function refresh() {
    try {
      const data = await api<{ leaders: Leader[] }>("/api/balatro/leaderboard");
      setLeaders(data.leaders || []);
    } catch {
      setLeaders([]);
    }
  }

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    fetch("/games/balatro/play.html", { method: "HEAD" })
      .then((r) => setPackOk(r.ok))
      .catch(() => setPackOk(false));
    try {
      const best = localStorage.getItem("school:balatro:bestAnte");
      if (best) setAnte(best);
    } catch {
      /* ignore */
    }
    return () => clearInterval(id);
  }, []);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const a = Math.round(Number(ante));
    if (!Number.isFinite(a) || a < 1 || a > 100) {
      setStatus("Enter ante 1–100");
      return;
    }
    try {
      await api("/api/balatro/submit", {
        method: "POST",
        body: JSON.stringify({ score: a * 10000 }),
      });
      try {
        localStorage.setItem("school:balatro:bestAnte", String(a));
      } catch {
        /* ignore */
      }
      setStatus(`Saved ante ${a}`);
      refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col relative bg-[#0a0a0a]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#111] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Balatro</span>
        <span className="text-xs opacity-90">
          Offline pack · tap/drag on phone · enter ante + SAVE
        </span>
        <a
          className="text-xs underline opacity-80 ml-auto"
          href="https://scratch.mit.edu/projects/1148867458"
          target="_blank"
          rel="noreferrer"
        >
          Scratch ↗
        </a>
      </div>

      <div className="relative flex-1 min-h-0">
        {packOk ? (
          <iframe
            title="Balatro Scratch"
            src="/games/balatro/play.html"
            className="absolute inset-0 w-full h-full border-0 bg-black"
            allow="autoplay; fullscreen; gamepad"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-white p-6 text-center">
            <div>
              <p className="text-lg font-semibold">Balatro pack is still loading…</p>
              <p className="text-sm opacity-80 mt-2">
                Refresh in a moment. The Scratch remake is served from this hub (no
                TurboWarp needed).
              </p>
            </div>
          </div>
        )}

        <aside className="absolute top-3 right-3 z-20 w-[min(170px,28vw)] max-h-[min(38vh,280px)] overflow-hidden rounded-lg border-2 border-[#3de0ff] bg-[rgba(6,14,28,0.92)] p-2 text-[#e8f7ff] shadow-[0_0_0_1px_#ff2bd6,0_8px_20px_rgba(0,0,0,.45)] font-mono text-xs flex flex-col gap-1">
          <h2 className="m-0 text-[15px] text-[#3de0ff] [text-shadow:2px_0_#ff2bd6,-1px_0_#3de0ff]">
            SCHOOL BOARD
          </h2>
          <p className="m-0 opacity-70">Best ante · #1 = trophy</p>
          <ol className="m-0 p-0 list-none overflow-auto flex-1">
            {leaders.length === 0 ? (
              <li>No scores yet</li>
            ) : (
              leaders.slice(0, 10).map((l, i) => (
                <li
                  key={l.username}
                  className="flex justify-between gap-1.5 border-b border-[#3de0ff]/15 py-0.5"
                >
                  <span>
                    <span className="text-[#ffd166]">{i === 0 ? "🏆" : `${i + 1}.`}</span>{" "}
                    {l.username}
                  </span>
                  <span>{formatAnte(l.score)}</span>
                </li>
              ))
            )}
          </ol>
          <form className="flex gap-1 mt-1" onSubmit={onSave}>
            <input
              className="min-w-0 flex-1 rounded border border-[#3de0ff] bg-[#0b1524] px-1.5 py-1 text-[#e8f7ff]"
              type="number"
              min={1}
              max={39}
              step={1}
              placeholder="Ante"
              value={ante}
              onChange={(e) => setAnte(e.target.value)}
            />
            <button
              type="submit"
              className="rounded bg-[#3de0ff] px-1.5 py-1 font-bold text-[#06101c]"
            >
              SAVE
            </button>
          </form>
          {status ? <p className="m-0 opacity-80">{status}</p> : null}
        </aside>
      </div>
      <TrophyBadge />
    </div>
  );
}
