import { TrophyBadge } from "../../components/TrophyBadge";

export function BalatroPage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#0d1a12]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#1a120c] text-[#ffe7a8] z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Balatro</span>
        <span className="text-xs opacity-90">
          Open Poker clone · blinds, jokers, shop · best ante auto-saves
        </span>
        <a
          className="text-xs underline opacity-80 ml-auto"
          href="https://github.com/papiguy/open-poker"
          target="_blank"
          rel="noreferrer"
        >
          GitHub ↗
        </a>
      </div>

      <iframe
        title="Open Poker Balatro clone"
        src="/games/balatro/index.html"
        className="flex-1 w-full min-h-0 border-0 bg-[#0d1a12]"
        style={{ height: "calc(100vh - 52px)" }}
        allow="autoplay"
      />
      <TrophyBadge />
    </div>
  );
}
