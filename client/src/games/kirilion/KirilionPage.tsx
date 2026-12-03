import { TrophyBadge } from "../../components/TrophyBadge";

export function KirilionPage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#061018]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0a1524] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Krillion</span>
        <span className="text-xs opacity-90">Unlimited · tap Begin Descent to play</span>
      </div>

      <iframe
        title="Krillion Endless"
        src="/games/krillion/index.html"
        className="flex-1 w-full min-h-0 border-0 bg-[#061018]"
        style={{ height: "calc(100vh - 52px)" }}
        allow="autoplay"
      />
      <TrophyBadge />
    </div>
  );
}
