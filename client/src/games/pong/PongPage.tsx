import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { TrophyBadge } from "../../components/TrophyBadge";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";

type Mode = "menu" | "ai" | "local" | "online";
type Leader = { username: string; score: number };

type NetState = {
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  leftY: number;
  rightY: number;
  scoreL: number;
  scoreR: number;
  serving: "L" | "R" | null;
  over: boolean;
  winner: "L" | "R" | null;
};

const W = 960;
const H = 540;
const PADDLE_W = 14;
const PADDLE_H = 90;
const BALL = 12;
const WIN = 11;
const MAX_SPEED = 14;

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export function PongPage() {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<Mode>("menu");
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [status, setStatus] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [onlineRole, setOnlineRole] = useState<"host" | "guest" | null>(null);
  const [onlineReady, setOnlineReady] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef<{ left: number | null; right: number | null; serve: boolean }>({
    left: null,
    right: null,
    serve: false,
  });
  const submittedRef = useRef(false);
  const pendingOnlineRef = useRef<null | { type: "create" } | { type: "join"; code: string }>(null);

  async function refreshLeaders() {
    try {
      const data = await api<{ leaders: Leader[] }>("/api/pong/leaderboard");
      setLeaders(data.leaders || []);
    } catch {
      setLeaders([]);
    }
  }

  useEffect(() => {
    refreshLeaders();
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (["arrowup", "arrowdown", " "].includes(e.key.toLowerCase())) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => {
    if (mode !== "online") {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setOnlineRole(null);
      setOnlineReady(false);
      setRoomCode("");
      return;
    }
    const socket = io({ path: "/socket.io", withCredentials: true });
    socketRef.current = socket;
    socket.on("pong:error", (msg: string) => setStatus(msg));
    socket.on("pong:room", (payload: { code: string; role: "host" | "guest" }) => {
      setRoomCode(payload.code);
      setOnlineRole(payload.role);
      setStatus(
        payload.role === "host"
          ? `Room ${payload.code} — waiting for opponent…`
          : `Joined ${payload.code}`,
      );
    });
    socket.on("pong:ready", () => {
      setOnlineReady(true);
      setStatus("Opponent connected — play!");
      submittedRef.current = false;
    });
    socket.on("pong:peer-left", () => {
      setOnlineReady(false);
      setStatus("Opponent left. Waiting again…");
    });
    const flushPending = () => {
      const pending = pendingOnlineRef.current;
      if (!pending) return;
      pendingOnlineRef.current = null;
      if (pending.type === "create") socket.emit("pong:create", { username: user?.username });
      else socket.emit("pong:join", { code: pending.code, username: user?.username });
    };
    if (socket.connected) flushPending();
    else socket.on("connect", flushPending);
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [mode, user?.username]);

  useEffect(() => {
    if (mode === "menu") return;
    if (mode === "online" && !onlineReady) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctxOrNull = canvas.getContext("2d");
    if (!ctxOrNull) return;
    const ctx = ctxOrNull;

    let leftY = H / 2 - PADDLE_H / 2;
    let rightY = H / 2 - PADDLE_H / 2;
    let ballX = W / 2;
    let ballY = H / 2;
    let ballVx = 0;
    let ballVy = 0;
    let scoreL = 0;
    let scoreR = 0;
    let serving: "L" | "R" | null = "L";
    let over = false;
    let winner: "L" | "R" | null = null;
    let raf = 0;
    let last = performance.now();
    submittedRef.current = false;

    const amHost = mode !== "online" || onlineRole === "host";
    const amGuest = mode === "online" && onlineRole === "guest";

    const mapTouch = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * W;
      const y = ((clientY - rect.top) / rect.height) * H;
      return { x, y };
    };
    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      const { x, y } = mapTouch(e.clientX, e.clientY);
      touchRef.current.serve = true;
      if (amGuest || (mode === "local" && x > W / 2)) {
        touchRef.current.right = y - PADDLE_H / 2;
      } else if (mode === "local" && x <= W / 2) {
        touchRef.current.left = y - PADDLE_H / 2;
      } else {
        touchRef.current.left = y - PADDLE_H / 2;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons === 0 && e.pointerType === "mouse") return;
      const { x, y } = mapTouch(e.clientX, e.clientY);
      if (amGuest || (mode === "local" && x > W / 2)) {
        touchRef.current.right = y - PADDLE_H / 2;
      } else if (mode === "local" && x <= W / 2) {
        touchRef.current.left = y - PADDLE_H / 2;
      } else if (!amGuest) {
        touchRef.current.left = y - PADDLE_H / 2;
      }
    };
    const onPointerUp = () => {
      touchRef.current.serve = false;
    };
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);

    function serve(from: "L" | "R") {
      ballX = from === "L" ? 80 : W - 80;
      ballY = H / 2;
      const dir = from === "L" ? 1 : -1;
      ballVx = dir * 6.5;
      ballVy = (Math.random() * 2 - 1) * 3.5;
      serving = null;
    }

    function resetPoint(nextServe: "L" | "R") {
      serving = nextServe;
      ballX = W / 2;
      ballY = H / 2;
      ballVx = 0;
      ballVy = 0;
      if (scoreL >= WIN && scoreL - scoreR >= 2) {
        over = true;
        winner = "L";
      } else if (scoreR >= WIN && scoreR - scoreL >= 2) {
        over = true;
        winner = "R";
      }
    }

    function applyNet(s: NetState) {
      ballX = s.ballX;
      ballY = s.ballY;
      ballVx = s.ballVx;
      ballVy = s.ballVy;
      leftY = s.leftY;
      rightY = s.rightY;
      scoreL = s.scoreL;
      scoreR = s.scoreR;
      serving = s.serving;
      over = s.over;
      winner = s.winner;
    }

    const onState = (s: NetState) => {
      if (amGuest) applyNet(s);
    };
    const onInput = (payload: { y: number }) => {
      if (amHost && mode === "online") rightY = clamp(payload.y, 0, H - PADDLE_H);
    };
    socketRef.current?.on("pong:state", onState);
    socketRef.current?.on("pong:input", onInput);

    async function maybeSubmitWin() {
      if (!over || submittedRef.current) return;
      const iWon =
        (mode === "ai" && winner === "L") ||
        (mode === "local" && winner === "L") ||
        (mode === "online" && onlineRole === "host" && winner === "L") ||
        (mode === "online" && onlineRole === "guest" && winner === "R");
      if (!iWon) return;
      submittedRef.current = true;
      try {
        await api("/api/pong/submit", {
          method: "POST",
          body: JSON.stringify({
            score: 1,
            mode: mode === "ai" ? "ai" : mode === "local" ? "local" : "online",
          }),
        });
        setStatus("Win saved to school board");
        refreshLeaders();
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Could not save win");
      }
    }

    function step(dt: number) {
      const keys = keysRef.current;
      const speed = 420 * dt;

      if (!amGuest) {
        if (keys["w"] || keys["a"]) leftY -= speed;
        if (keys["s"] || keys["d"]) leftY += speed;
        if (touchRef.current.left != null) leftY = touchRef.current.left;
        leftY = clamp(leftY, 0, H - PADDLE_H);
      }

      if (mode === "local") {
        if (keys["arrowup"]) rightY -= speed;
        if (keys["arrowdown"]) rightY += speed;
        if (touchRef.current.right != null) rightY = touchRef.current.right;
        rightY = clamp(rightY, 0, H - PADDLE_H);
      } else if (mode === "ai" && amHost) {
        const target = ballY - PADDLE_H / 2;
        const aiSpeed = 340 * dt;
        if (rightY + PADDLE_H / 2 < ballY - 8) rightY += aiSpeed;
        else if (rightY + PADDLE_H / 2 > ballY + 8) rightY -= aiSpeed;
        // slight lag so it's beatable
        rightY += (target - rightY) * 0.03;
        rightY = clamp(rightY, 0, H - PADDLE_H);
      } else if (mode === "online" && amGuest) {
        if (keys["w"] || keys["arrowup"] || keys["a"]) rightY -= speed;
        if (keys["s"] || keys["arrowdown"] || keys["d"]) rightY += speed;
        if (touchRef.current.right != null) rightY = touchRef.current.right;
        rightY = clamp(rightY, 0, H - PADDLE_H);
        socketRef.current?.emit("pong:input", { y: rightY });
      }

      if (serving && amHost && (keys[" "] || keys["enter"] || touchRef.current.serve)) {
        serve(serving);
        touchRef.current.serve = false;
      }

      if (!over && !serving && amHost) {
        ballX += ballVx;
        ballY += ballVy;

        if (ballY <= 0) {
          ballY = 0;
          ballVy = Math.abs(ballVy);
        } else if (ballY >= H - BALL) {
          ballY = H - BALL;
          ballVy = -Math.abs(ballVy);
        }

        // left paddle
        if (
          ballVx < 0 &&
          ballX <= 36 + PADDLE_W &&
          ballX >= 36 &&
          ballY + BALL >= leftY &&
          ballY <= leftY + PADDLE_H
        ) {
          ballX = 36 + PADDLE_W;
          const hit = (ballY + BALL / 2 - (leftY + PADDLE_H / 2)) / (PADDLE_H / 2);
          ballVx = Math.min(MAX_SPEED, Math.abs(ballVx) * 1.05);
          ballVy = hit * 7;
        }

        // right paddle
        if (
          ballVx > 0 &&
          ballX + BALL >= W - 36 - PADDLE_W &&
          ballX + BALL <= W - 36 &&
          ballY + BALL >= rightY &&
          ballY <= rightY + PADDLE_H
        ) {
          ballX = W - 36 - PADDLE_W - BALL;
          const hit = (ballY + BALL / 2 - (rightY + PADDLE_H / 2)) / (PADDLE_H / 2);
          ballVx = -Math.min(MAX_SPEED, Math.abs(ballVx) * 1.05);
          ballVy = hit * 7;
        }

        if (ballX + BALL < 0) {
          scoreR += 1;
          resetPoint("R");
        } else if (ballX > W) {
          scoreL += 1;
          resetPoint("L");
        }
      }

      if (mode === "online" && amHost) {
        const state: NetState = {
          ballX,
          ballY,
          ballVx,
          ballVy,
          leftY,
          rightY,
          scoreL,
          scoreR,
          serving,
          over,
          winner,
        };
        socketRef.current?.emit("pong:state", state);
      }

      void maybeSubmitWin();
    }

    function draw() {
      // table
      ctx.fillStyle = "#0b1a14";
      ctx.fillRect(0, 0, W, H);
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#145c45");
      grad.addColorStop(1, "#0d3d2e");
      ctx.fillStyle = grad;
      ctx.fillRect(40, 30, W - 80, H - 60);

      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 30, W - 80, H - 60);
      ctx.beginPath();
      ctx.moveTo(W / 2, 30);
      ctx.lineTo(W / 2, H - 30);
      ctx.stroke();

      // net
      ctx.fillStyle = "rgba(240,240,240,0.35)";
      for (let y = 34; y < H - 34; y += 10) {
        ctx.fillRect(W / 2 - 2, y, 4, 6);
      }

      // paddles
      ctx.fillStyle = "#f4f7fb";
      ctx.fillRect(36, leftY, PADDLE_W, PADDLE_H);
      ctx.fillStyle = "#c8f542";
      ctx.fillRect(W - 36 - PADDLE_W, rightY, PADDLE_W, PADDLE_H);

      // ball
      ctx.beginPath();
      ctx.fillStyle = "#fff7d6";
      ctx.arc(ballX + BALL / 2, ballY + BALL / 2, BALL / 2, 0, Math.PI * 2);
      ctx.fill();

      // scores
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.font = "700 48px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(scoreL), W / 2 - 80, 70);
      ctx.fillText(String(scoreR), W / 2 + 80, 70);

      ctx.font = "600 14px Outfit, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      const leftLabel = mode === "online" && onlineRole === "guest" ? "Opponent" : user?.username || "You";
      const rightLabel =
        mode === "ai" ? "AI" : mode === "local" ? "Player 2" : onlineRole === "guest" ? user?.username || "You" : "Opponent";
      ctx.fillText(leftLabel, W / 2 - 80, 92);
      ctx.fillText(rightLabel, W / 2 + 80, 92);

      if (serving && !over) {
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#fff";
        ctx.font = "700 28px Syne, sans-serif";
        ctx.fillText(amGuest ? "Waiting for serve…" : "SPACE / TAP to serve", W / 2, H / 2);
      }

      if (over) {
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#c8f542";
        ctx.font = "800 40px Syne, sans-serif";
        const winText =
          (winner === "L" && !amGuest) || (winner === "R" && amGuest)
            ? "You win!"
            : "You lose";
        ctx.fillText(winText, W / 2, H / 2 - 10);
        ctx.fillStyle = "#fff";
        ctx.font = "600 16px Outfit, sans-serif";
        ctx.fillText("Refresh modes from the top bar to play again", W / 2, H / 2 + 28);
      }
    }

    function loop(now: number) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      socketRef.current?.off("pong:state", onState);
      socketRef.current?.off("pong:input", onInput);
    };
  }, [mode, onlineReady, onlineRole, user?.username]);

  function startOnlineHost() {
    pendingOnlineRef.current = { type: "create" };
    setOnlineReady(false);
    setStatus("Creating room…");
    setMode("online");
  }

  function startOnlineJoin() {
    const code = joinInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      setStatus("Enter a 4-character room code");
      return;
    }
    pendingOnlineRef.current = { type: "join", code };
    setOnlineReady(false);
    setStatus(`Joining ${code}…`);
    setMode("online");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#07110d] text-white">
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 bg-[#0d1c16] border-b border-white/10 z-10">
        <a href="#hub" className="text-sm font-semibold underline">
          ← Hub
        </a>
        <span className="display text-lg text-[#c8f542]">Pong</span>
        <span className="text-xs opacity-80">First to 11 · win by 2</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            className="px-2 py-1 text-xs font-semibold border border-white/20 hover:border-[#c8f542]"
            onClick={() => {
              setMode("menu");
              setStatus("");
            }}
          >
            Menu
          </button>
        </div>
      </div>

      {mode === "menu" ? (
        <div className="flex-1 grid place-items-center p-6">
          <div className="w-full max-w-lg space-y-4">
            <h1 className="display text-4xl text-[#c8f542]">Pong</h1>
            <p className="text-sm text-white/70">
              Keyboard: W/S · Space serve · P2 arrows. Mobile: drag on your side of the table · tap to
              serve. Online: host shares a room code.
            </p>
            <div className="grid gap-2">
              <button
                className="rounded-none border border-[#c8f542] bg-[#c8f542]/15 px-4 py-3 text-left font-semibold hover:bg-[#c8f542]/25"
                onClick={() => {
                  setMode("ai");
                  setStatus("You are LEFT paddle");
                  submittedRef.current = false;
                }}
              >
                Vs AI
              </button>
              <button
                className="rounded-none border border-[#3de0ff] bg-[#3de0ff]/10 px-4 py-3 text-left font-semibold hover:bg-[#3de0ff]/20"
                onClick={() => {
                  setMode("local");
                  setStatus("Same keyboard · P1 W/S · P2 ↑/↓");
                  submittedRef.current = false;
                }}
              >
                Vs friend (same laptop)
              </button>
              <button
                className="rounded-none border border-[#ff4d6d] bg-[#ff4d6d]/10 px-4 py-3 text-left font-semibold hover:bg-[#ff4d6d]/20"
                onClick={startOnlineHost}
              >
                Online — create room
              </button>
              <div className="flex gap-2">
                <input
                  className="min-w-0 flex-1 border border-white/20 bg-black/30 px-3 py-2 uppercase tracking-widest"
                  placeholder="CODE"
                  maxLength={4}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                />
                <button
                  className="border border-white/30 px-4 py-2 font-semibold hover:border-white"
                  onClick={startOnlineJoin}
                >
                  Join
                </button>
              </div>
            </div>
            {status ? <p className="text-sm text-[#c8f542]">{status}</p> : null}
            <div className="border border-white/10 p-3">
              <p className="text-xs uppercase tracking-wider text-white/50 mb-2">School board · wins</p>
              <ol className="space-y-1 text-sm">
                {leaders.length === 0 ? (
                  <li className="opacity-60">No wins yet</li>
                ) : (
                  leaders.slice(0, 8).map((l, i) => (
                    <li key={l.username} className="flex justify-between">
                      <span>
                        {i === 0 ? "🏆 " : `${i + 1}. `}
                        {l.username}
                      </span>
                      <span>{l.score}</span>
                    </li>
                  ))
                )}
              </ol>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 relative grid place-items-center p-3">
          {mode === "online" && !onlineReady ? (
            <div className="text-center space-y-2">
              <p className="display text-3xl text-[#c8f542]">{roomCode || "…"}</p>
              <p className="text-sm opacity-80">{status || "Connecting…"}</p>
            </div>
          ) : (
            <>
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                className="w-full max-w-5xl border border-white/10 bg-black shadow-2xl"
              />
              <p className="absolute bottom-3 left-3 text-xs opacity-70">{status}</p>
              {roomCode ? (
                <p className="absolute bottom-3 right-3 text-xs opacity-70">Room {roomCode}</p>
              ) : null}
            </>
          )}
        </div>
      )}
      <TrophyBadge />
    </div>
  );
}
