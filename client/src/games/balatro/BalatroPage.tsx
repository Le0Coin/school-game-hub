import { TrophyBadge } from "../../components/TrophyBadge";

export function BalatroPage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#120c1c]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1a1228] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Balatro</span>
        <span className="text-xs opacity-90">
          Browslatro (MIT) · best ante auto-saves to school board
        </span>
        <a
          className="text-xs underline opacity-80 ml-auto"
          href="https://github.com/oreoshake-s-team/browslatro"
          target="_blank"
          rel="noreferrer"
        >
          GitHub ↗
        </a>
      </div>

      <iframe
        title="Browslatro"
        src="/games/balatro/index.html"
        className="flex-1 w-full min-h-0 border-0 bg-[#120c1c]"
        style={{ height: "calc(100vh - 52px)" }}
        allow="autoplay"
      />
      <TrophyBadge />
    </div>
  );
}
