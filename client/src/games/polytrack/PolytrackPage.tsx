import { TrophyBadge } from "../../components/TrophyBadge";

export function PolytrackPage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-black">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0b1220] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Polytrack</span>
        <span className="text-xs opacity-80">
          School board is in-game · Original by{" "}
          <a
            className="underline"
            href="https://www.kodub.com/apps/polytrack"
            target="_blank"
            rel="noreferrer"
          >
            Kodub
          </a>
        </span>
      </div>

      <iframe
        title="PolyTrack"
        src="/games/polytrack/index.html"
        className="w-full flex-1 min-h-0 border-0 bg-black"
        style={{ height: "calc(100vh - 44px)" }}
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />
      <TrophyBadge />
    </div>
  );
}
