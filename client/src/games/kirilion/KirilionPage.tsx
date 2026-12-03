import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";

type Leader = { username: string; score: number };

export function KirilionPage() {
  const [score, setScore] = useState("");
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const data = await api<{ leaders: Leader[] }>("/api/kirilion/leaderboard");
    setLeaders(data.leaders);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function submit() {
    setMessage("");
    try {
      const res = await api<{ leaders: Leader[] }>("/api/kirilion/submit", {
        method: "POST",
        body: JSON.stringify({ score: Number(score) }),
      });
      setLeaders(res.leaders);
      setMessage(`Saved score ${score}`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Submit failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1a0f14] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Krillion</span>
        <span className="text-xs opacity-90">
          Endless practice (MIT OpenKrillion) · Unlimited runs · Not the official krillion.io
        </span>
      </div>

      <iframe
        title="Krillion Endless"
        src="/games/krillion/index.html"
        className="w-full flex-1 min-h-[70vh] border-0 bg-[#061018]"
        allow="autoplay"
      />

      <div className="px-4 py-3 bg-white/90 border-t border-[var(--line)] grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold mb-1">Submit your dive score</p>
          <div className="flex gap-2">
            <input
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder="e.g. 420"
              className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
            />
            <button onClick={submit} className="rounded-xl bg-[var(--coral)] text-white px-4 py-2 text-sm font-bold">
              Submit
            </button>
          </div>
          {message && <p className="text-sm mt-2 font-semibold">{message}</p>}
        </div>
        <div>
          <p className="display text-lg">School high scores</p>
          <ul className="text-sm space-y-1">
            {leaders.map((l, i) => (
              <li key={l.username} className="flex justify-between font-semibold">
                <span>
                  {i === 0 ? "🏆 " : `${i + 1}. `}
                  {l.username}
                </span>
                <span>{l.score}</span>
              </li>
            ))}
            {leaders.length === 0 && <li className="text-[var(--moss)]">No scores yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
