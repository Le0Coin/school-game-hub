import { useEffect, useRef, type RefObject } from "react";

type KeyDef = { label: string; key: string; code?: string; wide?: boolean };

const DEFAULT_KEYS: KeyDef[] = [
  { label: "↑", key: "ArrowUp", code: "ArrowUp" },
  { label: "←", key: "ArrowLeft", code: "ArrowLeft" },
  { label: "↓", key: "ArrowDown", code: "ArrowDown" },
  { label: "→", key: "ArrowRight", code: "ArrowRight" },
  { label: "W", key: "w", code: "KeyW" },
  { label: "A", key: "a", code: "KeyA" },
  { label: "S", key: "s", code: "KeyS" },
  { label: "D", key: "d", code: "KeyD" },
  { label: "Space", key: " ", code: "Space", wide: true },
  { label: "Enter", key: "Enter", code: "Enter", wide: true },
];

function fire(target: Window, type: "keydown" | "keyup", def: KeyDef) {
  const ev = new KeyboardEvent(type, {
    key: def.key,
    code: def.code || def.key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(ev);
  try {
    target.document.dispatchEvent(ev);
  } catch {
    /* ignore */
  }
}

/** On-screen keys that inject keyboard events into a same-origin game iframe. */
export function MobileKeyPad({
  iframeRef,
  keys = DEFAULT_KEYS,
}: {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  keys?: KeyDef[];
}) {
  const held = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      for (const k of held.current) {
        const def = keys.find((x) => x.key === k);
        if (def) fire(win, "keyup", def);
      }
      held.current.clear();
    };
  }, [iframeRef, keys]);

  function press(def: KeyDef) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    held.current.add(def.key);
    fire(win, "keydown", def);
  }

  function release(def: KeyDef) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    held.current.delete(def.key);
    fire(win, "keyup", def);
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center p-3 sm:p-4">
      <div className="pointer-events-auto grid max-w-md grid-cols-4 gap-2 rounded-2xl border border-white/15 bg-black/55 p-2 backdrop-blur-md">
        {keys.map((def) => (
          <button
            key={def.label}
            type="button"
            className={`select-none rounded-xl border border-white/25 bg-white/10 px-2 py-3 text-sm font-bold text-white active:bg-[var(--lane)] active:text-black ${
              def.wide ? "col-span-2" : ""
            }`}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.target as HTMLButtonElement).setPointerCapture(e.pointerId);
              press(def);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              release(def);
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              release(def);
            }}
          >
            {def.label}
          </button>
        ))}
      </div>
    </div>
  );
}
