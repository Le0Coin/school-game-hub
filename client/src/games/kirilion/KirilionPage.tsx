import { useRef } from "react";
import { MobileKeyPad } from "../../components/MobileKeyPad";
import { TrophyBadge } from "../../components/TrophyBadge";

const KRILLION_KEYS = [
  { label: "Enter", key: "Enter", code: "Enter", wide: true },
  { label: "Esc", key: "Escape", code: "Escape" },
];

export function KirilionPage() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  return (
    <div className="min-h-screen flex flex-col relative bg-[#061018]">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0a1524] text-white z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg">Krillion</span>
        <span className="text-xs opacity-90">
          Unlimited · tap Begin Descent · works on phone/iPad keyboard
        </span>
      </div>

      <div className="relative flex-1 min-h-0">
        <iframe
          ref={iframeRef}
          title="Krillion Endless"
          src="/games/krillion/index.html"
          className="absolute inset-0 w-full h-full border-0 bg-[#061018]"
          allow="autoplay"
        />
        <div className="sm:hidden">
          <MobileKeyPad iframeRef={iframeRef} keys={KRILLION_KEYS} />
        </div>
      </div>
      <TrophyBadge />
    </div>
  );
}
