import { useEffect, useState } from "react";
import { api, formatTime } from "../../lib/api";
import { TrophyBadge } from "../../components/TrophyBadge";

type TrackInfo = {
  id: string;
  name: string;
  bestMs: number | null;
  leaders: { username: string; time_ms: number }[];
};

export function PolytrackPage() {
  const [tracks, setTracks] = useState<TrackInfo[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const load = () =>
      api<{ tracks: TrackInfo[] }>("/api/poly/tracks")
        .then((d) => setTracks(d.tracks))
        .catch(() => {});
    load();
    const id = setInterval(load, 4000);
    const onMsg = (e: MessageEvent) => {
      if (e?.data?.type === "school-poly-submit") load();
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearInterval(id);
      window.removeEventListener("message", onMsg);
    };
  }, [tick]);

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[var(--moss-deep)] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Polytrack</span>
        <span className="text-xs opacity-90">
          School leaderboard is automatic · Original by{" "}
          <a className="underline" href="https://www.kodub.com/apps/polytrack" target="_blank" rel="noreferrer">
            Kodub
          </a>
        </span>
        <button
          className="ml-auto text-xs font-semibold underline"
          onClick={() => setTick((t) => t + 1)}
        >
          Refresh boards
        </button>
      </div>

      <iframe
        title="PolyTrack"
        src="/games/polytrack/index.html"
        className="w-full flex-1 min-h-[72vh] border-0 bg-black"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />

      <div className="px-4 py-3 bg-white/95 border-t border-[var(--line)] max-h-40 overflow-auto">
        <p className="text-xs font-semibold text-[var(--moss)] mb-1">
          School records update live when you finish a run (in-game leaderboard uses the school board).
        </p>
        <div className="flex gap-4 overflow-x-auto pb-1">
          {tracks
            .filter((t) => t.leaders.length)
            .map((t) => (
              <div key={t.id} className="min-w-[140px] text-xs">
                <p className="font-bold">{t.name}</p>
                <p>
                  🏆 {t.leaders[0]?.username} · {formatTime(t.leaders[0]?.time_ms || 0)}
                </p>
              </div>
            ))}
          {tracks.every((t) => !t.leaders.length) && (
            <p className="text-sm text-[var(--moss)]">No school times yet — finish a track.</p>
          )}
        </div>
      </div>
      <TrophyBadge />
    </div>
  );
}
