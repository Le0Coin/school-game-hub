import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { TrophyBadge } from "../../components/TrophyBadge";

type Leader = { username: string; kills: number; deaths: number };

export function FortnitePage() {
  const [leaders, setLeaders] = useState<Leader[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await api<{ leaders: Leader[] }>("/api/fortnite/leaderboard");
      setLeaders(data.leaders);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    const onMsg = (e: MessageEvent) => {
      if (e?.data?.type === "school-score" && e.data.game === "fortnite") load();
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearInterval(id);
      window.removeEventListener("message", onMsg);
    };
  }, [load]);

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1d3557] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Dropzone</span>
        <span className="text-xs opacity-90">
          iPad touch sticks · kills auto-save when a match ends
        </span>
      </div>

      <iframe
        title="Oneshot Royale"
        src="/games/oneshot/index.html"
        className="w-full flex-1 min-h-[72vh] border-0 bg-[#87b7ff]"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />

      <div className="px-4 py-3 bg-white/95 border-t border-[var(--line)]">
        <p className="display text-lg mb-1">Kill leaders</p>
        <ul className="text-sm space-y-1 max-h-28 overflow-auto">
          {leaders.map((l, i) => (
            <li key={l.username} className="flex justify-between font-semibold">
              <span>
                {i === 0 ? "🏆 " : `${i + 1}. `}
                {l.username}
              </span>
              <span>
                {l.kills} K / {l.deaths} D
              </span>
            </li>
          ))}
          {leaders.length === 0 && (
            <li className="text-[var(--moss)]">Play a match — elims post automatically.</li>
          )}
        </ul>
      </div>
      <TrophyBadge />
    </div>
  );
}
