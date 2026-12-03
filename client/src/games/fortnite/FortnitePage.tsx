import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import * as THREE from "three";
import { api } from "../../lib/api";

type Player = {
  id: string;
  username: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  kills: number;
  alive: boolean;
  color: string;
};

type Leader = { username: string; kills: number; deaths: number };

function Dummy({ color }: { color: string; username?: string }) {
  return (
    <group>
      <mesh position={[0, 1, 0]} castShadow>
        <boxGeometry args={[0.9, 1.4, 0.6]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 2.05, 0]}>
        <boxGeometry args={[0.55, 0.55, 0.55]} />
        <meshStandardMaterial color="#f3efe4" />
      </mesh>
      <mesh position={[0, 2.7, 0]}>
        <sphereGeometry args={[0.05]} />
      </mesh>
    </group>
  );
}

function Arena({
  me,
  others,
  shots,
  lookYaw,
  lookPitch,
}: {
  me: Player | null;
  others: Player[];
  shots: { id: number; x: number; y: number; z: number; dirX: number; dirY: number; dirZ: number; t: number }[];
  lookYaw: number;
  lookPitch: number;
}) {
  const cam = useRef<THREE.Group>(null);

  useFrame(({ camera }) => {
    if (!me || !cam.current) return;
    const behind = 5.5;
    const height = 3.2;
    const tx = me.x - Math.sin(lookYaw) * behind;
    const tz = me.z - Math.cos(lookYaw) * behind;
    const ty = me.y + height + Math.sin(lookPitch) * 2;
    camera.position.lerp(new THREE.Vector3(tx, ty, tz), 0.2);
    camera.lookAt(me.x, me.y + 1.4 + lookPitch * 2, me.z);
  });

  return (
    <>
      <color attach="background" args={["#87b7ff"]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[30, 50, 10]} intensity={1.15} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#5fad6a" />
      </mesh>
      {/* roblox-y buildings */}
      {[
        [20, 4, 15, 8, 8, 8],
        [-25, 3, -10, 10, 6, 10],
        [5, 5, -28, 6, 10, 6],
        [-12, 2.5, 22, 12, 5, 7],
        [35, 6, -35, 5, 12, 5],
        [-40, 4, 30, 9, 8, 9],
      ].map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]} castShadow receiveShadow>
          <boxGeometry args={[b[3], b[4], b[5]]} />
          <meshStandardMaterial color={i % 2 ? "#d9d2c5" : "#c26e4a"} />
        </mesh>
      ))}
      {/* cover crates */}
      {Array.from({ length: 18 }).map((_, i) => (
        <mesh
          key={`c${i}`}
          position={[
            Math.sin(i * 2.1) * 45,
            0.6,
            Math.cos(i * 1.7) * 45,
          ]}
          castShadow
        >
          <boxGeometry args={[2.2, 1.2, 2.2]} />
          <meshStandardMaterial color="#e6a23c" />
        </mesh>
      ))}

      {me && (
        <group position={[me.x, me.y, me.z]} rotation={[0, me.yaw, 0]}>
          <Dummy color={me.color} username={me.username} />
        </group>
      )}
      {others.map((p) =>
        p.alive ? (
          <group key={p.id} position={[p.x, p.y, p.z]} rotation={[0, p.yaw, 0]}>
            <Dummy color={p.color} username={p.username} />
          </group>
        ) : null,
      )}
      {shots.map((s) => (
        <mesh key={s.id} position={[s.x, s.y, s.z]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color="#fff3bf" />
        </mesh>
      ))}
      <group ref={cam} />
    </>
  );
}

export function FortnitePage() {
  const [status, setStatus] = useState("Connecting…");
  const [me, setMe] = useState<Player | null>(null);
  const [others, setOthers] = useState<Player[]>([]);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [feed, setFeed] = useState<string[]>([]);
  const [lookYaw, setLookYaw] = useState(0);
  const [lookPitch, setLookPitch] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const moveRef = useRef({ x: 0, y: 0 });
  const lookRef = useRef({ x: 0, y: 0 });
  const meRef = useRef<Player | null>(null);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const shotsRef = useRef<
    { id: number; x: number; y: number; z: number; dirX: number; dirY: number; dirZ: number; t: number }[]
  >([]);
  const [shots, setShots] = useState<typeof shotsRef.current>([]);
  const shotId = useRef(0);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    let alive = true;
    let socket: Socket | null = null;

    (async () => {
      try {
        const { token } = await api<{ token: string }>("/api/session-token");
        const board = await api<{ leaders: Leader[] }>("/api/fortnite/leaderboard");
        if (!alive) return;
        setLeaders(board.leaders);

        socket = io("/fortnite", {
          path: "/socket.io",
          auth: { token },
          withCredentials: true,
        });
        socketRef.current = socket;

        socket.on("connect", () => setStatus("In Dropzone — game never ends"));
        socket.on("connect_error", () => setStatus("Could not join — refresh"));

        socket.on("snapshot", (data: { you: Player; players: Player[]; leaderboard: Leader[] }) => {
          setMe(data.you);
          yawRef.current = data.you.yaw;
          setLookYaw(data.you.yaw);
          setOthers(data.players.filter((p) => p.id !== data.you.id));
          setLeaders(data.leaderboard);
        });
        socket.on("player:join", (p: Player) => {
          setOthers((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p]));
        });
        socket.on("player:leave", (id: string) => {
          setOthers((prev) => prev.filter((p) => p.id !== id));
        });
        socket.on("player:update", (u: Partial<Player> & { id: string }) => {
          setOthers((prev) =>
            prev.map((p) => (p.id === u.id ? { ...p, ...u } : p)),
          );
        });
        socket.on("player:hurt", ({ id, hp }: { id: string; hp: number }) => {
          setMe((m) => (m && m.id === id ? { ...m, hp } : m));
          setOthers((prev) => prev.map((p) => (p.id === id ? { ...p, hp } : p)));
        });
        socket.on(
          "player:kill",
          (k: {
            killerId: string;
            killerName: string;
            victimId: string;
            victimName: string;
            killerKills: number;
            leaderboard: Leader[];
          }) => {
            setFeed((f) => [`${k.killerName} eliminated ${k.victimName}`, ...f].slice(0, 6));
            setLeaders(k.leaderboard);
            setMe((m) =>
              m
                ? m.id === k.killerId
                  ? { ...m, kills: k.killerKills }
                  : m.id === k.victimId
                    ? { ...m, alive: false, hp: 0 }
                    : m
                : m,
            );
            setOthers((prev) =>
              prev.map((p) =>
                p.id === k.victimId
                  ? { ...p, alive: false, hp: 0 }
                  : p.id === k.killerId
                    ? { ...p, kills: k.killerKills }
                    : p,
              ),
            );
          },
        );
        socket.on("player:respawn", (p: Player) => {
          setMe((m) => (m && m.id === p.id ? { ...p } : m));
          setOthers((prev) => prev.map((o) => (o.id === p.id ? p : o)));
        });
        socket.on(
          "shot",
          (s: { from: string; x: number; y: number; z: number; dirX: number; dirY: number; dirZ: number }) => {
            const id = ++shotId.current;
            const bullet = { id, ...s, t: performance.now() };
            shotsRef.current = [...shotsRef.current, bullet];
            setShots(shotsRef.current);
          },
        );
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Failed to join");
      }
    })();

    return () => {
      alive = false;
      socket?.disconnect();
    };
  }, []);

  // local movement + look loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = meRef.current;
      if (m && m.alive) {
        yawRef.current += lookRef.current.x * 2.4 * dt;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current - lookRef.current.y * 1.6 * dt,
          -0.5,
          0.5,
        );
        setLookYaw(yawRef.current);
        setLookPitch(pitchRef.current);

        const speed = 14;
        const fx = Math.sin(yawRef.current);
        const fz = Math.cos(yawRef.current);
        const rx = Math.sin(yawRef.current + Math.PI / 2);
        const rz = Math.cos(yawRef.current + Math.PI / 2);
        const mx = moveRef.current.x;
        const my = moveRef.current.y;
        m.x += (fx * my + rx * mx) * speed * dt;
        m.z += (fz * my + rz * mx) * speed * dt;
        m.yaw = yawRef.current;
        m.x = THREE.MathUtils.clamp(m.x, -60, 60);
        m.z = THREE.MathUtils.clamp(m.z, -60, 60);
        setMe({ ...m });
        socketRef.current?.emit("move", {
          x: m.x,
          y: m.y,
          z: m.z,
          yaw: m.yaw,
        });
      }

      // advance bullets visually
      const tnow = performance.now();
      shotsRef.current = shotsRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.dirX * 90 * dt,
          y: s.y + s.dirY * 90 * dt,
          z: s.z + s.dirZ * 90 * dt,
        }))
        .filter((s) => tnow - s.t < 400);
      setShots([...shotsRef.current]);

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const shoot = useCallback(() => {
    const m = meRef.current;
    if (!m || !m.alive) return;
    const dirX = Math.sin(yawRef.current) * Math.cos(pitchRef.current);
    const dirY = Math.sin(pitchRef.current);
    const dirZ = Math.cos(yawRef.current) * Math.cos(pitchRef.current);
    socketRef.current?.emit("shoot", { dirX, dirY, dirZ });
  }, []);

  const stickStyle = useMemo(
    () =>
      "absolute w-28 h-28 rounded-full bg-black/25 border border-white/30 touch-none select-none",
    [],
  );

  return (
    <div className="min-h-screen px-2 py-3 sm:px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between px-2 mb-2">
          <div>
            <a href="#hub" className="text-sm font-semibold text-[var(--moss)]">
              ← Hub
            </a>
            <h1 className="display text-2xl sm:text-3xl text-[var(--moss-deep)]">
              Dropzone FFA
            </h1>
            <p className="text-xs sm:text-sm text-[var(--moss)]">{status}</p>
          </div>
          <div className="text-right text-sm font-semibold">
            <div>HP {me?.hp ?? 0}</div>
            <div>Kills {me?.kills ?? 0}</div>
          </div>
        </div>

        <div className="relative rounded-3xl overflow-hidden border border-[var(--line)] h-[min(72vh,620px)] bg-[#87b7ff]">
          <Canvas shadows camera={{ fov: 60, position: [0, 8, 12] }}>
            <Arena
              me={me}
              others={others}
              shots={shots}
              lookYaw={lookYaw}
              lookPitch={lookPitch}
            />
          </Canvas>

          {/* kill feed */}
          <div className="absolute top-3 right-3 space-y-1 text-right pointer-events-none">
            {feed.map((f, i) => (
              <p
                key={i}
                className="text-xs font-semibold text-white bg-black/40 rounded-lg px-2 py-1"
              >
                {f}
              </p>
            ))}
          </div>

          {!me?.alive && me && (
            <div className="absolute inset-0 grid place-items-center bg-black/40 pointer-events-none">
              <p className="display text-2xl text-white">Respawning…</p>
            </div>
          )}

          {/* mobile / always-on roblox-style controls */}
          <Joystick
            className={`${stickStyle} left-4 bottom-6`}
            onChange={(x, y) => {
              moveRef.current = { x, y };
            }}
            label="Move"
          />
          <Joystick
            className={`${stickStyle} right-4 bottom-28`}
            onChange={(x, y) => {
              lookRef.current = { x, y };
            }}
            label="Look"
          />
          <button
            className="absolute right-6 bottom-6 w-20 h-20 rounded-full bg-[var(--coral)] text-white font-bold shadow-lg active:scale-95"
            onPointerDown={(e) => {
              e.preventDefault();
              shoot();
            }}
          >
            FIRE
          </button>
        </div>

        <div className="mt-4 rounded-3xl bg-white/70 border border-[var(--line)] p-4">
          <h2 className="display text-xl mb-2">Kill leaders</h2>
          <p className="text-xs text-[var(--moss)] mb-2">
            Top killer holds the Dropzone trophy on the hub board.
          </p>
          <ul className="space-y-1">
            {leaders.map((l, i) => (
              <li key={l.username} className="flex justify-between text-sm font-semibold">
                <span>
                  {i === 0 ? "🏆 " : `${i + 1}. `}
                  {l.username}
                </span>
                <span>
                  {l.kills} K / {l.deaths} D
                </span>
              </li>
            ))}
            {leaders.length === 0 && (
              <li className="text-sm text-[var(--moss)]">No kills yet — be first.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Joystick({
  className,
  onChange,
  label,
}: {
  className: string;
  onChange: (x: number, y: number) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const update = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (clientX - cx) / (r.width / 2);
    let dy = (clientY - cy) / (r.height / 2);
    const mag = Math.hypot(dx, dy) || 1;
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    setKnob({ x: dx, y: dy });
    // y inverted so up is forward
    onChange(dx, -dy);
  };

  return (
    <div
      ref={ref}
      className={className}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        update(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        e.currentTarget.releasePointerCapture(e.pointerId);
        setKnob({ x: 0, y: 0 });
        onChange(0, 0);
      }}
    >
      <div
        className="absolute w-12 h-12 rounded-full bg-white/70 left-1/2 top-1/2"
        style={{
          transform: `translate(calc(-50% + ${knob.x * 36}px), calc(-50% + ${knob.y * 36}px))`,
        }}
      />
      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white/90">
        {label}
      </span>
    </div>
  );
}
