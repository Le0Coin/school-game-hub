import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { TrophyBadge } from "../../components/TrophyBadge";

type Leader = { username: string; score: number };

export function KirilionPage() {
  const [leaders, setLeaders] = useState<Leader[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await api<{ leaders: Leader[] }>("/api/kirilion/leaderboard");
      setLeaders(data.leaders);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    const onMsg = (e: MessageEvent) => {
      if (e?.data?.type === "school-score" && e.data.game === "krillion") load();
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearInterval(id);
      window.removeEventListener("message", onMsg);
    };
  }, [load]);

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1a0f14] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Krillion</span>
        <span className="text-xs opacity-90">
          Unlimited · scores auto-save to the school board
        </span>
      </div>

      <iframe
        title="Krillion Endless"
        src="/games/krillion/index.html"
        className="w-full flex-1 min-h-[72vh] border-0 bg-[#061018]"
        allow="autoplay"
      />

      <div className="px-4 py-3 bg-white/95 border-t border-[var(--line)]">
        <p className="display text-lg mb-1">School high scores</p>
        <ul className="text-sm space-y-1 max-h-28 overflow-auto">
          {leaders.map((l, i) => (
            <li key={l.username} className="flex justify-between font-semibold">
              <span>
                {i === 0 ? "🏆 " : `${i + 1}. `}
                {l.username}
              </span>
              <span>{l.score}</span>
            </li>
          ))}
          {leaders.length === 0 && (
            <li className="text-[var(--moss)]">Finish a dive — scores post automatically.</li>
          )}
        </ul>
      </div>
      <TrophyBadge />
    </div>
  );
}
