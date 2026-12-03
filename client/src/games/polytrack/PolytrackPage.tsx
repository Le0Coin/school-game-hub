import { useRef } from "react";
import { MobileKeyPad } from "../../components/MobileKeyPad";
import { TrophyBadge } from "../../components/TrophyBadge";

export function PolytrackPage() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  return (
    <div className="min-h-screen flex flex-col relative bg-black">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0b1220] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Polytrack</span>
        <span className="text-xs opacity-80">
          School board is in-game · touch pad on phones/iPads · Original by{" "}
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

      <div className="relative flex-1 min-h-0">
        <iframe
          ref={iframeRef}
          title="PolyTrack"
          src="/games/polytrack/index.html"
          className="absolute inset-0 w-full h-full border-0 bg-black"
          allow="autoplay; fullscreen; gamepad; pointer-lock"
        />
        <div className="sm:hidden">
          <MobileKeyPad iframeRef={iframeRef} />
        </div>
      </div>
      <TrophyBadge />
    </div>
  );
}
