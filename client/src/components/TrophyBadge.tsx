import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

type TrophyData = {
  trophies: number;
  board: { username: string; trophies: number }[];
};

export function TrophyBadge() {
  const [data, setData] = useState<TrophyData | null>(null);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const d = await api<TrophyData>("/api/me/trophies");
      setData(d);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    const onMsg = (e: MessageEvent) => {
      if (e?.data?.type === "school-score" || e?.data?.type === "school-poly-submit") {
        refresh();
      }
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearInterval(id);
      window.removeEventListener("message", onMsg);
    };
  }, [refresh]);

  const count = data?.trophies ?? 0;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2">
      {open && (
        <div className="w-64 max-h-72 overflow-auto border border-[var(--line)] bg-[rgba(7,11,20,0.95)] p-3 text-sm text-white shadow-[var(--shadow)]">
          <p className="display text-base mb-2 text-[var(--lane)]">Trophy board</p>
          <ul className="space-y-1">
            {(data?.board || []).map((b, i) => (
              <li key={b.username} className="flex justify-between font-semibold">
                <span>
                  {i === 0 ? "★ " : `${i + 1}. `}
                  {b.username}
                </span>
                <span className="text-[var(--cyan)]">{b.trophies}</span>
              </li>
            ))}
            {(data?.board || []).length === 0 && (
              <li className="text-[var(--ink-dim)]">No trophies yet.</li>
            )}
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="h-14 w-14 rounded-full bg-[var(--amber)] text-[#1a1204] shadow-lg border-2 border-white/80 flex flex-col items-center justify-center font-bold leading-none"
        aria-label="Your trophies"
        title="Your trophies"
      >
        <span className="text-xl">🏆</span>
        <span className="text-xs">{count}</span>
      </button>
    </div>
  );
}
