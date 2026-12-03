import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { getTrack, nearestOnTrack, sampleTrack, type TrackDef } from "./tracks";

type Controls = { throttle: number; steer: number };

function buildRoadGeometry(track: TrackDef) {
  const { points, width } = track;
  const half = width / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    positions.push(a[0] + nx * half, 0.02, a[1] + nz * half);
    positions.push(a[0] - nx * half, 0.02, a[1] - nz * half);
  }
  for (let i = 0; i < n; i++) {
    const i0 = i * 2;
    const i1 = i0 + 1;
    const i2 = ((i + 1) % n) * 2;
    const i3 = i2 + 1;
    indices.push(i0, i2, i1, i1, i2, i3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function Car({ color = "#e6a23c" }: { color?: string }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.4, 0.45, 2.4]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.85, -0.15]} castShadow>
        <boxGeometry args={[1.2, 0.35, 1.2]} />
        <meshStandardMaterial color="#13231c" roughness={0.3} />
      </mesh>
      {[
        [-0.7, 0.28, 0.75],
        [0.7, 0.28, 0.75],
        [-0.7, 0.28, -0.75],
        [0.7, 0.28, -0.75],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.28, 0.22, 12]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      ))}
    </group>
  );
}

function RaceWorld({
  track,
  controlsRef,
  onHud,
  running,
}: {
  track: TrackDef;
  controlsRef: React.MutableRefObject<Controls>;
  onHud: (h: {
    speed: number;
    lap: number;
    timeMs: number;
    finished: boolean;
    offTrack: boolean;
  }) => void;
  running: boolean;
}) {
  const car = useRef<THREE.Group>(null);
  const speed = useRef(0);
  const yaw = useRef(0);
  const progress = useRef(0);
  const lap = useRef(1);
  const crossed = useRef(false);
  const start = useRef<number | null>(null);
  const finished = useRef(false);
  const roadGeo = useMemo(() => buildRoadGeometry(track), [track]);
  const { camera } = useThree();

  useEffect(() => {
    const s = sampleTrack(track.points, 0);
    if (car.current) {
      car.current.position.set(s.x, 0, s.z);
    }
    yaw.current = s.yaw;
    speed.current = 0;
    progress.current = 0;
    lap.current = 1;
    crossed.current = false;
    start.current = null;
    finished.current = false;
  }, [track]);

  useFrame((_, dt) => {
    if (!car.current || !running || finished.current) return;
    const c = controlsRef.current;
    const maxSpeed = 42;
    const accel = 28;
    const brake = 36;
    const drag = 6;

    if (c.throttle > 0) speed.current += accel * c.throttle * dt;
    if (c.throttle < 0) speed.current += brake * c.throttle * dt;
    speed.current -= Math.sign(speed.current) * drag * dt;
    speed.current = THREE.MathUtils.clamp(speed.current, -12, maxSpeed);

    const steerFactor = THREE.MathUtils.clamp(Math.abs(speed.current) / 18, 0.25, 1);
    yaw.current += c.steer * 1.9 * steerFactor * dt * Math.sign(speed.current || 1);

    const forward = new THREE.Vector3(Math.sin(yaw.current), 0, Math.cos(yaw.current));
    car.current.position.addScaledVector(forward, speed.current * dt);
    car.current.rotation.y = yaw.current;

    const near = nearestOnTrack(
      track.points,
      car.current.position.x,
      car.current.position.z,
    );
    const offTrack = near.distToCenter > track.width * 0.55;
    if (offTrack) {
      speed.current *= 0.96;
      // soft pull back toward road
      car.current.position.x += (near.x - car.current.position.x) * 0.04;
      car.current.position.z += (near.z - car.current.position.z) * 0.04;
    }

    // lap detection via progress wrap
    const prev = progress.current;
    progress.current = near.t;
    if (start.current === null && Math.abs(speed.current) > 1) {
      start.current = performance.now();
    }
    if (prev > 0.85 && near.t < 0.15 && !crossed.current) {
      crossed.current = true;
      if (lap.current >= track.laps) {
        finished.current = true;
      } else {
        lap.current += 1;
      }
    }
    if (near.t > 0.3) crossed.current = false;

    const camTarget = car.current.position
      .clone()
      .add(new THREE.Vector3(-Math.sin(yaw.current) * 10, 5.5, -Math.cos(yaw.current) * 10));
    camera.position.lerp(camTarget, 1 - Math.pow(0.001, dt));
    camera.lookAt(
      car.current.position.x + Math.sin(yaw.current) * 4,
      1.2,
      car.current.position.z + Math.cos(yaw.current) * 4,
    );

    const timeMs = start.current ? performance.now() - start.current : 0;
    onHud({
      speed: Math.abs(speed.current),
      lap: lap.current,
      timeMs,
      finished: finished.current,
      offTrack,
    });
  });

  // decorative walls / markers
  const markers = useMemo(() => {
    const m: { x: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const s = sampleTrack(track.points, i / 36);
      m.push(s);
    }
    return m;
  }, [track]);

  return (
    <>
      <color attach="background" args={["#9fd7c7"]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[40, 60, 20]} intensity={1.1} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#6faf7d" />
      </mesh>
      <mesh geometry={roadGeo} receiveShadow>
        <meshStandardMaterial color="#3a3f45" roughness={0.9} />
      </mesh>
      {/* start/finish stripe */}
      {(() => {
        const s = sampleTrack(track.points, 0);
        return (
          <mesh position={[s.x, 0.05, s.z]} rotation={[0, s.yaw, 0]}>
            <boxGeometry args={[track.width, 0.05, 1.2]} />
            <meshStandardMaterial color="#f3efe4" />
          </mesh>
        );
      })()}
      {markers.map((m, i) => (
        <group key={i} position={[m.x, 0, m.z]} rotation={[0, m.yaw, 0]}>
          <mesh position={[track.width / 2 + 0.4, 0.6, 0]}>
            <boxGeometry args={[0.35, 1.2, 0.35]} />
            <meshStandardMaterial color={i % 2 ? "#f3efe4" : "#d95d39"} />
          </mesh>
          <mesh position={[-(track.width / 2 + 0.4), 0.6, 0]}>
            <boxGeometry args={[0.35, 1.2, 0.35]} />
            <meshStandardMaterial color={i % 2 ? "#d95d39" : "#f3efe4"} />
          </mesh>
        </group>
      ))}
      <group ref={car}>
        <Car />
      </group>
    </>
  );
}

export function PolyRace({
  trackId,
  onFinish,
}: {
  trackId: string;
  onFinish: (timeMs: number) => void;
}) {
  const track = getTrack(trackId);
  const controlsRef = useRef<Controls>({ throttle: 0, steer: 0 });
  const [hud, setHud] = useState({
    speed: 0,
    lap: 1,
    timeMs: 0,
    finished: false,
    offTrack: false,
  });
  const [running, setRunning] = useState(true);
  const submitted = useRef(false);

  useEffect(() => {
    submitted.current = false;
    setRunning(true);
    setHud({ speed: 0, lap: 1, timeMs: 0, finished: false, offTrack: false });
  }, [trackId]);

  useEffect(() => {
    if (hud.finished && !submitted.current) {
      submitted.current = true;
      setRunning(false);
      onFinish(hud.timeMs);
    }
  }, [hud.finished, hud.timeMs, onFinish]);

  useEffect(() => {
    const keys = new Set<string>();
    const sync = () => {
      let throttle = 0;
      let steer = 0;
      if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) throttle += 1;
      if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) throttle -= 1;
      if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) steer += 1;
      if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) steer -= 1;
      controlsRef.current = { throttle, steer };
    };
    const down = (e: KeyboardEvent) => {
      keys.add(e.key);
      sync();
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.key);
      sync();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const setTouch = (partial: Partial<Controls>) => {
    controlsRef.current = { ...controlsRef.current, ...partial };
  };

  return (
    <div className="relative w-full h-[min(70vh,640px)] rounded-3xl overflow-hidden border border-[var(--line)] bg-[#0f3d2e]">
      <Canvas shadows camera={{ position: [0, 8, 12], fov: 55 }}>
        <RaceWorld
          track={track}
          controlsRef={controlsRef}
          running={running}
          onHud={setHud}
        />
      </Canvas>
      <div className="absolute top-3 left-3 right-3 flex justify-between gap-2 text-white pointer-events-none">
        <div className="rounded-xl bg-black/45 px-3 py-2 text-sm font-semibold backdrop-blur">
          Lap {hud.lap}/{track.laps}
          {hud.offTrack ? " · OFF TRACK" : ""}
        </div>
        <div className="rounded-xl bg-black/45 px-3 py-2 text-sm font-semibold backdrop-blur">
          {(hud.timeMs / 1000).toFixed(2)}s · {hud.speed.toFixed(0)} u/s
        </div>
      </div>
      {hud.finished && (
        <div className="absolute inset-0 grid place-items-center bg-black/45">
          <p className="display text-3xl text-white">Finished!</p>
        </div>
      )}
      {/* mobile controls */}
      <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end pointer-events-none sm:hidden">
        <div className="flex gap-2 pointer-events-auto">
          <button
            className="w-16 h-16 rounded-2xl bg-white/25 text-white font-bold"
            onTouchStart={(e) => {
              e.preventDefault();
              setTouch({ steer: 1 });
            }}
            onTouchEnd={() => setTouch({ steer: 0 })}
          >
            ◀
          </button>
          <button
            className="w-16 h-16 rounded-2xl bg-white/25 text-white font-bold"
            onTouchStart={(e) => {
              e.preventDefault();
              setTouch({ steer: -1 });
            }}
            onTouchEnd={() => setTouch({ steer: 0 })}
          >
            ▶
          </button>
        </div>
        <div className="flex flex-col gap-2 pointer-events-auto">
          <button
            className="w-20 h-14 rounded-2xl bg-[var(--amber)] text-[var(--ink)] font-bold"
            onTouchStart={(e) => {
              e.preventDefault();
              setTouch({ throttle: 1 });
            }}
            onTouchEnd={() => setTouch({ throttle: 0 })}
          >
            GAS
          </button>
          <button
            className="w-20 h-12 rounded-2xl bg-white/25 text-white font-bold"
            onTouchStart={(e) => {
              e.preventDefault();
              setTouch({ throttle: -1 });
            }}
            onTouchEnd={() => setTouch({ throttle: 0 })}
          >
            BRAKE
          </button>
        </div>
      </div>
      <p className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden sm:block text-xs text-white/80 pointer-events-none">
        WASD / Arrows to drive
      </p>
    </div>
  );
}
