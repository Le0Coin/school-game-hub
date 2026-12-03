export type TrackDef = {
  id: string;
  name: string;
  laps: number;
  /** Closed loop control points on XZ plane */
  points: [number, number][];
  width: number;
};

function oval(scaleX: number, scaleZ: number, n = 48): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * scaleX, Math.sin(a) * scaleZ]);
  }
  return pts;
}

function wavy(scaleX: number, scaleZ: number, waves: number, amp: number, n = 64): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = t * Math.PI * 2;
    const r = 1 + Math.sin(a * waves) * amp;
    pts.push([Math.cos(a) * scaleX * r, Math.sin(a) * scaleZ * r]);
  }
  return pts;
}

export const TRACKS: TrackDef[] = [
  {
    id: "summit-sprint",
    name: "Summit Sprint",
    laps: 3,
    width: 10,
    points: wavy(70, 45, 3, 0.18),
  },
  {
    id: "harbor-loop",
    name: "Harbor Loop",
    laps: 3,
    width: 11,
    points: oval(80, 40),
  },
  {
    id: "neon-canyon",
    name: "Neon Canyon",
    laps: 3,
    width: 9,
    points: wavy(60, 55, 5, 0.28),
  },
  {
    id: "schoolyard",
    name: "Schoolyard Circuit",
    laps: 2,
    width: 12,
    points: [
      [40, 0],
      [50, 20],
      [30, 45],
      [0, 50],
      [-35, 35],
      [-50, 0],
      [-35, -35],
      [0, -48],
      [35, -35],
      [48, -10],
    ],
  },
  {
    id: "skybridge",
    name: "Skybridge",
    laps: 3,
    width: 10,
    points: wavy(75, 35, 2, 0.35, 56),
  },
];

export function getTrack(id: string) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

/** Sample the closed polyline; returns position + tangent yaw */
export function sampleTrack(
  points: [number, number][],
  t: number,
): { x: number; z: number; yaw: number; dist: number } {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLens.push(len);
    total += len;
  }
  let d = ((t % 1) + 1) % 1 * total;
  const dist = d;
  for (let i = 0; i < points.length; i++) {
    const len = segLens[i];
    if (d <= len) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const u = len === 0 ? 0 : d / len;
      const x = a[0] + (b[0] - a[0]) * u;
      const z = a[1] + (b[1] - a[1]) * u;
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return { x, z, yaw, dist };
    }
    d -= len;
  }
  const p = points[0];
  return { x: p[0], z: p[1], yaw: 0, dist };
}

export function trackLength(points: [number, number][]) {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}

export function nearestOnTrack(
  points: [number, number][],
  x: number,
  z: number,
): { t: number; distToCenter: number; x: number; z: number; yaw: number } {
  const len = trackLength(points);
  let best = { t: 0, distToCenter: Infinity, x: 0, z: 0, yaw: 0 };
  const steps = 240;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const s = sampleTrack(points, t);
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < best.distToCenter) {
      best = { t, distToCenter: d, x: s.x, z: s.z, yaw: s.yaw };
    }
  }
  // refine progress along length for lap detection
  best.t = (best.t * len) / len;
  return best;
}
