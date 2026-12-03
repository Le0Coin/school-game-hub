import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import { getSessionUser, recordFortniteKill, fortniteLeaderboard } from "./db.js";

export type Vec3 = { x: number; y: number; z: number };

export type PlayerState = {
  id: string;
  userId: number;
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

const MAP = { min: -60, max: 60 };
const COLORS = ["#e85d04", "#2a9d8f", "#e9c46a", "#264653", "#f4a261", "#e76f51", "#8ecae6", "#219ebc"];

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

function spawnPoint(): Vec3 {
  return {
    x: (Math.random() - 0.5) * 100,
    y: 2,
    z: (Math.random() - 0.5) * 100,
  };
}

export function attachFortnite(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: true, credentials: true },
  });

  const players = new Map<string, PlayerState>();
  let colorIdx = 0;

  const nsp = io.of("/fortnite");

  nsp.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    const user = getSessionUser(token);
    if (!user) {
      next(new Error("unauthorized"));
      return;
    }
    (socket as Socket & { userId?: number; username?: string }).userId = user.id;
    (socket as Socket & { userId?: number; username?: string }).username = user.username;
    next();
  });

  nsp.on("connection", (socket) => {
    const userId = (socket as Socket & { userId: number }).userId;
    const username = (socket as Socket & { username: string }).username;
    const spawn = spawnPoint();
    const state: PlayerState = {
      id: socket.id,
      userId,
      username,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      yaw: Math.random() * Math.PI * 2,
      hp: 100,
      kills: 0,
      alive: true,
      color: COLORS[colorIdx++ % COLORS.length],
    };
    players.set(socket.id, state);

    socket.emit("snapshot", {
      you: state,
      players: [...players.values()],
      leaderboard: fortniteLeaderboard(15),
    });
    socket.broadcast.emit("player:join", state);

    socket.on("move", (payload: Partial<PlayerState>) => {
      const p = players.get(socket.id);
      if (!p || !p.alive) return;
      if (typeof payload.x === "number") p.x = clamp(payload.x, MAP.min, MAP.max);
      if (typeof payload.y === "number") p.y = clamp(payload.y, 0, 40);
      if (typeof payload.z === "number") p.z = clamp(payload.z, MAP.min, MAP.max);
      if (typeof payload.yaw === "number") p.yaw = payload.yaw;
      socket.broadcast.emit("player:update", {
        id: p.id,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        hp: p.hp,
        alive: p.alive,
      });
    });

    socket.on("shoot", (payload: { dirX: number; dirY: number; dirZ: number }) => {
      const shooter = players.get(socket.id);
      if (!shooter || !shooter.alive) return;
      const dx = payload.dirX;
      const dy = payload.dirY;
      const dz = payload.dirZ;
      const len = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / len;
      const ny = dy / len;
      const nz = dz / len;

      nsp.emit("shot", {
        from: shooter.id,
        x: shooter.x,
        y: shooter.y + 1.2,
        z: shooter.z,
        dirX: nx,
        dirY: ny,
        dirZ: nz,
      });

      let best: { id: string; dist: number } | null = null;
      for (const [id, target] of players) {
        if (id === socket.id || !target.alive) continue;
        const vx = target.x - shooter.x;
        const vy = target.y + 1 - (shooter.y + 1.2);
        const vz = target.z - shooter.z;
        const dist = Math.hypot(vx, vy, vz);
        if (dist > 55 || dist < 0.5) continue;
        const dot = (vx * nx + vy * ny + vz * nz) / dist;
        if (dot < 0.97) continue;
        const lateral = Math.sqrt(Math.max(0, dist * dist - (dot * dist) ** 2));
        if (lateral > 1.4) continue;
        if (!best || dist < best.dist) best = { id, dist };
      }

      if (best) {
        const victim = players.get(best.id)!;
        victim.hp -= 28;
        if (victim.hp <= 0) {
          victim.hp = 0;
          victim.alive = false;
          shooter.kills += 1;
          recordFortniteKill(shooter.userId, victim.userId);
          nsp.emit("player:kill", {
            killerId: shooter.id,
            killerName: shooter.username,
            victimId: victim.id,
            victimName: victim.username,
            killerKills: shooter.kills,
            leaderboard: fortniteLeaderboard(15),
          });
          setTimeout(() => {
            const again = players.get(best!.id);
            if (!again) return;
            const s = spawnPoint();
            again.x = s.x;
            again.y = s.y;
            again.z = s.z;
            again.hp = 100;
            again.alive = true;
            nsp.emit("player:respawn", again);
          }, 2500);
        } else {
          nsp.emit("player:hurt", { id: victim.id, hp: victim.hp });
        }
      }
    });

    socket.on("disconnect", () => {
      players.delete(socket.id);
      nsp.emit("player:leave", socket.id);
    });
  });

  return io;
}
