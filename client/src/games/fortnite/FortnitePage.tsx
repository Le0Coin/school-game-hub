import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";

type Leader = { username: string; kills: number; deaths: number };

/**
 * Hosts Oneshot Royale (MIT) — browser Fortnite-style battle royale.
 * Source: https://github.com/EricSpencer00/fortnite-oneshot
 */
export function FortnitePage() {
  const [kills, setKills] = useState("");
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const data = await api<{ leaders: Leader[] }>("/api/fortnite/leaderboard");
    setLeaders(data.leaders);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function submit() {
    setMessage("");
    const n = Math.max(0, Math.floor(Number(kills)));
    if (!Number.isFinite(n)) {
      setMessage("Enter a kill count");
      return;
    }
    try {
      // reuse kill recorder: record N kills for this user via repeated API not available —
      // use dedicated submit endpoint if present; fall back to poly-style custom
      const res = await api<{ leaders: Leader[] }>("/api/fortnite/submit", {
        method: "POST",
        body: JSON.stringify({ kills: n }),
      });
      setLeaders(res.leaders);
      setMessage(`Saved ${n} kills`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Submit failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1d3557] text-white">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Dropzone</span>
        <span className="text-xs opacity-90">
          Oneshot Royale (MIT) · Fortnite-style BR ·{" "}
          <a
            className="underline"
            href="https://github.com/EricSpencer00/fortnite-oneshot"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </span>
      </div>

      <iframe
        title="Oneshot Royale"
        src="/games/oneshot/index.html"
        className="w-full flex-1 min-h-[70vh] border-0 bg-[#87b7ff]"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />

      <div className="px-4 py-3 bg-white/90 border-t border-[var(--line)] grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold mb-1">Submit elim count to school board</p>
          <div className="flex gap-2">
            <input
              value={kills}
              onChange={(e) => setKills(e.target.value)}
              placeholder="kills"
              className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm w-28"
            />
            <button onClick={submit} className="rounded-xl bg-[var(--sky)] text-white px-4 py-2 text-sm font-bold">
              Submit
            </button>
          </div>
          {message && <p className="text-sm mt-2 font-semibold">{message}</p>}
        </div>
        <div>
          <p className="display text-lg">Kill leaders</p>
          <ul className="text-sm space-y-1">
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
            {leaders.length === 0 && <li className="text-[var(--moss)]">No kills yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
