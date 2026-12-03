import { useCallback, useEffect, useState } from "react";
import { api, formatTime } from "../../lib/api";
import { PolyRace } from "./PolyRace";

type TrackInfo = {
  id: string;
  name: string;
  laps: number;
  bestMs: number | null;
  leaders: { username: string; time_ms: number }[];
};

export function PolytrackPage() {
  const [tracks, setTracks] = useState<TrackInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [leaders, setLeaders] = useState<{ username: string; time_ms: number }[]>([]);
  const [key, setKey] = useState(0);

  const load = useCallback(async () => {
    const data = await api<{ tracks: TrackInfo[] }>("/api/poly/tracks");
    setTracks(data.tracks);
    if (!selected && data.tracks[0]) setSelected(data.tracks[0].id);
  }, [selected]);

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, [load]);

  const onFinish = useCallback(
    async (timeMs: number) => {
      if (!selected) return;
      try {
        const res = await api<{
          leaders: { username: string; time_ms: number }[];
        }>("/api/poly/submit", {
          method: "POST",
          body: JSON.stringify({ trackId: selected, timeMs }),
        });
        setLeaders(res.leaders);
        setMessage(`Time submitted: ${formatTime(timeMs)}`);
        await load();
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Submit failed");
      }
    },
    [selected, load],
  );

  const current = tracks.find((t) => t.id === selected);

  return (
    <div className="min-h-screen px-4 py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <a href="#hub" className="text-sm font-semibold text-[var(--moss)]">
              ← Hub
            </a>
            <h1 className="display text-3xl sm:text-4xl text-[var(--moss-deep)]">Polytrack</h1>
            <p className="text-sm text-[var(--moss)]">
              Beat the track. First place keeps the trophy.
            </p>
          </div>
          {selected && (
            <button
              onClick={() => {
                setKey((k) => k + 1);
                setMessage("");
              }}
              className="rounded-xl bg-[var(--moss)] text-white px-4 py-2 font-semibold"
            >
              Restart
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 mb-3">
          {tracks.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setSelected(t.id);
                setKey((k) => k + 1);
                setLeaders(t.leaders);
                setMessage("");
              }}
              className={`shrink-0 rounded-2xl px-4 py-2 text-sm font-semibold border ${
                selected === t.id
                  ? "bg-[var(--amber)] border-transparent"
                  : "bg-white/70 border-[var(--line)]"
              }`}
            >
              {t.name}
              {t.bestMs != null ? ` · ${formatTime(t.bestMs)}` : ""}
            </button>
          ))}
        </div>

        {selected && (
          <PolyRace key={`${selected}-${key}`} trackId={selected} onFinish={onFinish} />
        )}

        {message && (
          <p className="mt-3 font-semibold text-[var(--moss-deep)]">{message}</p>
        )}

        <div className="mt-5 rounded-3xl bg-white/70 border border-[var(--line)] p-4">
          <h2 className="display text-xl mb-2">
            {current?.name || "Track"} leaderboard
          </h2>
          <ul className="space-y-1">
            {(leaders.length ? leaders : current?.leaders || []).map((l, i) => (
              <li key={l.username + i} className="flex justify-between text-sm font-semibold">
                <span>
                  {i === 0 ? "🏆 " : `${i + 1}. `}
                  {l.username}
                </span>
                <span>{formatTime(l.time_ms)}</span>
              </li>
            ))}
            {(leaders.length ? leaders : current?.leaders || []).length === 0 && (
              <li className="text-sm text-[var(--moss)]">No times yet.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
