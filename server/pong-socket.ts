import type { Server as HttpServer } from "http";
import { Server } from "socket.io";

type Room = {
  code: string;
  hostId: string;
  guestId: string | null;
};

const rooms = new Map<string, Room>();
const socketRoom = new Map<string, string>();

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

export function attachPongSockets(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: false },
  });

  io.on("connection", (socket) => {
    socket.on("pong:create", () => {
      let code = makeCode();
      while (rooms.has(code)) code = makeCode();
      rooms.set(code, { code, hostId: socket.id, guestId: null });
      socketRoom.set(socket.id, code);
      socket.join(code);
      socket.emit("pong:room", { code, role: "host" });
    });

    socket.on("pong:join", (payload: { code?: string }) => {
      const code = String(payload?.code || "")
        .trim()
        .toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        socket.emit("pong:error", "Room not found");
        return;
      }
      if (room.guestId) {
        socket.emit("pong:error", "Room is full");
        return;
      }
      room.guestId = socket.id;
      socketRoom.set(socket.id, code);
      socket.join(code);
      socket.emit("pong:room", { code, role: "guest" });
      io.to(code).emit("pong:ready");
    });

    socket.on("pong:state", (state) => {
      const code = socketRoom.get(socket.id);
      if (!code) return;
      const room = rooms.get(code);
      if (!room || room.hostId !== socket.id) return;
      socket.to(code).emit("pong:state", state);
    });

    socket.on("pong:input", (payload) => {
      const code = socketRoom.get(socket.id);
      if (!code) return;
      const room = rooms.get(code);
      if (!room || room.guestId !== socket.id) return;
      socket.to(code).emit("pong:input", payload);
    });

    socket.on("disconnect", () => {
      const code = socketRoom.get(socket.id);
      socketRoom.delete(socket.id);
      if (!code) return;
      const room = rooms.get(code);
      if (!room) return;
      if (room.hostId === socket.id) {
        io.to(code).emit("pong:error", "Host left — room closed");
        for (const [sid, c] of socketRoom) {
          if (c === code) socketRoom.delete(sid);
        }
        rooms.delete(code);
        return;
      }
      if (room.guestId === socket.id) {
        room.guestId = null;
        io.to(code).emit("pong:peer-left");
      }
    });
  });

  return io;
}
