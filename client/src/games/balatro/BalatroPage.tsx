import { TrophyBadge } from "../../components/TrophyBadge";

export function BalatroPage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#0a0a0a]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#111] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Balatro</span>
        <span className="text-xs opacity-90">
          Scratch remake · enter your ante + SAVE on the school board
        </span>
        <a
          className="text-xs underline opacity-80 ml-auto"
          href="https://scratch.mit.edu/projects/1208252788"
          target="_blank"
          rel="noreferrer"
        >
          Scratch ↗
        </a>
      </div>

      <iframe
        title="Balatro Scratch"
        src="/games/balatro/index.html"
        className="flex-1 w-full min-h-0 border-0 bg-black"
        style={{ height: "calc(100vh - 52px)" }}
        allow="autoplay; fullscreen; gamepad"
      />
      <TrophyBadge />
    </div>
  );
}
