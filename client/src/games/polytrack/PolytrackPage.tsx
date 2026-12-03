import { useCallback, useEffect, useState } from "react";
import { api, formatTime } from "../../lib/api";

type TrackInfo = {
  id: string;
  name: string;
  laps: number;
  bestMs: number | null;
  leaders: { username: string; time_ms: number }[];
};

export function PolytrackPage() {
  const [tracks, setTracks] = useState<TrackInfo[]>([]);
  const [trackId, setTrackId] = useState("summit-sprint");
  const [timeText, setTimeText] = useState("");
  const [message, setMessage] = useState("");
  const [leaders, setLeaders] = useState<{ username: string; time_ms: number }[]>([]);

  const load = useCallback(async () => {
    const data = await api<{ tracks: TrackInfo[] }>("/api/poly/tracks");
    setTracks(data.tracks);
    const cur = data.tracks.find((t) => t.id === trackId) || data.tracks[0];
    if (cur) {
      setTrackId(cur.id);
      setLeaders(cur.leaders);
    }
  }, [trackId]);

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, [load]);

  async function submit() {
    setMessage("");
    // Accept m:ss.mmm or seconds
    const raw = timeText.trim();
    let timeMs = 0;
    if (raw.includes(":")) {
      const [m, rest] = raw.split(":");
      const sec = Number(rest);
      timeMs = Math.round(Number(m) * 60000 + sec * 1000);
    } else {
      timeMs = Math.round(Number(raw) * 1000);
    }
    try {
      const res = await api<{ leaders: { username: string; time_ms: number }[] }>(
        "/api/poly/submit",
        { method: "POST", body: JSON.stringify({ trackId, timeMs }) },
      );
      setLeaders(res.leaders);
      setMessage(`Saved ${formatTime(timeMs)}`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Submit failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[var(--moss-deep)] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Polytrack</span>
        <span className="text-xs opacity-90">
          Unofficial reupload · Original by{" "}
          <a className="underline" href="https://www.kodub.com/apps/polytrack" target="_blank" rel="noreferrer">
            Kodub
          </a>{" "}
          ·{" "}
          <a className="underline" href="https://www.crazygames.com/game/polytrack" target="_blank" rel="noreferrer">
            CrazyGames
          </a>
        </span>
      </div>

      <iframe
        title="PolyTrack"
        src="/games/polytrack/index.html"
        className="w-full flex-1 min-h-[70vh] border-0 bg-black"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />

      <div className="px-4 py-3 bg-white/90 border-t border-[var(--line)] grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold mb-1">Submit a track time to the school board</p>
          <div className="flex flex-wrap gap-2">
            <select
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
              placeholder="0:42.150 or 42.15"
              className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
            />
            <button
              onClick={submit}
              className="rounded-xl bg-[var(--amber)] px-4 py-2 text-sm font-bold"
            >
              Submit
            </button>
          </div>
          {message && <p className="text-sm mt-2 font-semibold">{message}</p>}
        </div>
        <div>
          <p className="display text-lg">School leaderboard</p>
          <ul className="text-sm space-y-1">
            {leaders.map((l, i) => (
              <li key={l.username + i} className="flex justify-between font-semibold">
                <span>
                  {i === 0 ? "🏆 " : `${i + 1}. `}
                  {l.username}
                </span>
                <span>{formatTime(l.time_ms)}</span>
              </li>
            ))}
            {leaders.length === 0 && <li className="text-[var(--moss)]">No times yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
