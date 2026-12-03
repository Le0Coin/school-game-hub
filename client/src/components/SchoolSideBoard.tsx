import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

type Row = { label: string; value: string; username: string };

export function SchoolSideBoard({
  title,
  endpoint,
  mapRows,
  game,
}: {
  title: string;
  endpoint: string;
  mapRows: (data: unknown) => Row[];
  game: string;
}) {
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await api(endpoint);
      setRows(mapRows(data));
    } catch {
      /* ignore */
    }
  }, [endpoint, mapRows]);

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    const onMsg = (e: MessageEvent) => {
      if (e?.data?.type === "school-score" && e.data.game === game) load();
    };
    window.addEventListener("message", onMsg);
    return () => {
      clearInterval(id);
      window.removeEventListener("message", onMsg);
    };
  }, [load, game]);

  return (
    <aside className="school-side-board pointer-events-auto absolute top-16 right-3 bottom-20 w-[min(280px,34vw)] z-20 flex flex-col gap-2 p-3 border-2 border-[#3de0ff] bg-[rgba(6,14,28,0.9)] text-[#e8f7ff] shadow-[0_0_0_1px_#ff2bd6,0_12px_40px_rgba(0,0,0,.45)] backdrop-blur-sm">
      <h2 className="m-0 text-[22px] tracking-wide text-[#3de0ff] [text-shadow:2px_0_#ff2bd6,-1px_0_#3de0ff] font-[VT323,ui-monospace,monospace]">
        {title}
      </h2>
      <p className="m-0 text-xs opacity-70">Live · auto updates</p>
      <ol className="m-0 p-0 list-none overflow-auto flex-1 text-sm space-y-1 font-[VT323,ui-monospace,monospace]">
        {rows.length === 0 && <li className="opacity-60">No scores yet.</li>}
        {rows.slice(0, 15).map((r, i) => (
          <li
            key={r.username + i}
            className="flex justify-between gap-2 border-b border-[rgba(61,224,255,.15)] py-1"
          >
            <span>
              <span className="text-[#ffd166] inline-block min-w-[1.4em]">
                {i === 0 ? "🏆" : `${i + 1}.`}
              </span>{" "}
              {r.label}
            </span>
            <span>{r.value}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
