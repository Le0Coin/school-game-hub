import { TrophyBadge } from "../../components/TrophyBadge";

export function FortnitePage() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#0a1524]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0a1524] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Dropzone</span>
        <span className="text-xs opacity-90">iPad sticks · kills auto-save</span>
      </div>

      <iframe
        title="Oneshot Royale"
        src="/games/oneshot/index.html"
        className="flex-1 w-full min-h-0 border-0 bg-[#87b7ff]"
        style={{ height: "calc(100vh - 52px)" }}
        allow="autoplay; fullscreen; gamepad; pointer-lock"
      />
      <TrophyBadge />
    </div>
  );
}
