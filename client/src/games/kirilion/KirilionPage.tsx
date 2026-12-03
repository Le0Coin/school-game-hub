import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";

type Leader = { username: string; score: number };

/**
 * Kirilion — endless neon flyer.
 * Dodge blocks, skim rings for points. Unlimited runs per day.
 */
export function KirilionPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [bestRun, setBestRun] = useState(0);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [message, setMessage] = useState("");
  const stateRef = useRef({
    y: 0,
    vy: 0,
    t: 0,
    score: 0,
    dead: false,
    hold: false,
    obstacles: [] as { x: number; y: number; w: number; h: number; ring?: boolean }[],
  });

  const loadBoard = useCallback(async () => {
    const data = await api<{ leaders: Leader[] }>("/api/kirilion/leaderboard");
    setLeaders(data.leaders);
  }, []);

  useEffect(() => {
    loadBoard().catch(() => {});
  }, [loadBoard]);

  const submit = useCallback(
    async (finalScore: number) => {
      try {
        const res = await api<{ leaders: Leader[] }>("/api/kirilion/submit", {
          method: "POST",
          body: JSON.stringify({ score: finalScore }),
        });
        setLeaders(res.leaders);
        setMessage(`Score ${finalScore} saved`);
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Could not save");
      }
    },
    [],
  );

  useEffect(() => {
    if (!playing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const s = stateRef.current;
    s.y = 0;
    s.vy = 0;
    s.t = 0;
    s.score = 0;
    s.dead = false;
    s.obstacles = [];
    setScore(0);

    let raf = 0;
    let last = performance.now();

    const spawn = () => {
      const ring = Math.random() < 0.35;
      if (ring) {
        s.obstacles.push({
          x: 1.2,
          y: (Math.random() - 0.5) * 1.4,
          w: 0.18,
          h: 0.18,
          ring: true,
        });
      } else {
        const h = 0.35 + Math.random() * 0.7;
        const top = Math.random() < 0.5;
        s.obstacles.push({
          x: 1.25,
          y: top ? 1 - h / 2 : -1 + h / 2,
          w: 0.22,
          h,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const w = canvas.width;
      const h = canvas.height;

      // physics
      const lift = s.hold ? 2.8 : -2.2;
      s.vy += lift * dt;
      s.vy = Math.max(-1.8, Math.min(1.8, s.vy));
      s.y += s.vy * dt;
      if (Math.abs(s.y) > 0.92) {
        s.dead = true;
      }

      s.t += dt;
      const speed = 0.55 + Math.min(1.2, s.t * 0.03);
      if (Math.random() < dt * (1.2 + s.t * 0.05)) spawn();

      for (const o of s.obstacles) o.x -= speed * dt;
      s.obstacles = s.obstacles.filter((o) => o.x > -1.3);

      // collisions in normalized space ship at x=-0.55
      const sx = -0.55;
      const sy = s.y;
      const sr = 0.07;
      for (const o of s.obstacles) {
        const hit =
          Math.abs(sx - o.x) < o.w / 2 + sr && Math.abs(sy - o.y) < o.h / 2 + sr;
        if (!hit) continue;
        if (o.ring) {
          s.score += 50;
          o.x = -9;
        } else {
          s.dead = true;
        }
      }
      s.score += dt * 12 * (1 + s.t * 0.05);
      setScore(Math.floor(s.score));

      // draw
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#1a0f14");
      g.addColorStop(1, "#3a1520");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // grid
      ctx.strokeStyle = "rgba(233, 196, 106, 0.15)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const y = ((i / 12 + s.t * 0.1) % 1) * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const toX = (nx: number) => ((nx + 1) / 2) * w;
      const toY = (ny: number) => ((1 - ny) / 2) * h;

      for (const o of s.obstacles) {
        ctx.fillStyle = o.ring ? "#e6a23c" : "#d95d39";
        if (o.ring) {
          ctx.beginPath();
          ctx.arc(toX(o.x), toY(o.y), (o.w * w) / 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = "#e6a23c";
          ctx.lineWidth = 4;
          ctx.stroke();
        } else {
          ctx.fillRect(
            toX(o.x) - (o.w * w) / 4,
            toY(o.y) - (o.h * h) / 4,
            (o.w * w) / 2,
            (o.h * h) / 2,
          );
        }
      }

      // ship
      ctx.save();
      ctx.translate(toX(sx), toY(sy));
      ctx.rotate(s.vy * 0.35);
      ctx.fillStyle = "#4ea8a0";
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-16, 12);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-16, -12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (s.dead) {
        const finalScore = Math.floor(s.score);
        setPlaying(false);
        setBestRun((b) => Math.max(b, finalScore));
        submit(finalScore);
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, submit]);

  useEffect(() => {
    const down = () => {
      stateRef.current.hold = true;
    };
    const up = () => {
      stateRef.current.hold = false;
    };
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" || e.key === "ArrowUp") {
        e.preventDefault();
        down();
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space" || e.key === "ArrowUp") up();
    });
    return () => {};
  }, []);

  return (
    <div className="min-h-screen px-4 py-6">
      <div className="max-w-3xl mx-auto">
        <a href="#hub" className="text-sm font-semibold text-[var(--moss)]">
          ← Hub
        </a>
        <h1 className="display text-3xl sm:text-4xl text-[var(--moss-deep)]">Kirilion</h1>
        <p className="text-sm text-[var(--moss)] mb-4">
          Hold to climb, release to dive. Grab rings, dodge blocks. Unlimited runs — best
          score owns the trophy.
        </p>

        <div className="relative rounded-3xl overflow-hidden border border-[var(--line)] shadow-[var(--shadow)]">
          <canvas
            ref={canvasRef}
            width={900}
            height={520}
            className="w-full h-auto touch-none bg-black"
            onPointerDown={() => {
              stateRef.current.hold = true;
              if (!playing) setPlaying(true);
            }}
            onPointerUp={() => {
              stateRef.current.hold = false;
            }}
            onPointerLeave={() => {
              stateRef.current.hold = false;
            }}
          />
          <div className="absolute top-3 left-3 right-3 flex justify-between text-white font-semibold text-sm">
            <span className="rounded-lg bg-black/40 px-3 py-1">Score {score}</span>
            <span className="rounded-lg bg-black/40 px-3 py-1">Best {bestRun}</span>
          </div>
          {!playing && (
            <button
              onClick={() => {
                setMessage("");
                setPlaying(true);
              }}
              className="absolute inset-0 grid place-items-center bg-black/35"
            >
              <span className="display text-2xl text-white anim-glow rounded-2xl bg-[var(--coral)] px-6 py-3">
                {score > 0 ? "Run again" : "Start Kirilion"}
              </span>
            </button>
          )}
        </div>

        {message && <p className="mt-3 font-semibold">{message}</p>}

        <div className="mt-5 rounded-3xl bg-white/70 border border-[var(--line)] p-4">
          <h2 className="display text-xl mb-2">High scores</h2>
          <ul className="space-y-1">
            {leaders.map((l, i) => (
              <li key={l.username} className="flex justify-between text-sm font-semibold">
                <span>
                  {i === 0 ? "🏆 " : `${i + 1}. `}
                  {l.username}
                </span>
                <span>{l.score}</span>
              </li>
            ))}
            {leaders.length === 0 && (
              <li className="text-sm text-[var(--moss)]">No scores yet.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
