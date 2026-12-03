import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

export function AuthScreen() {
  const { refresh } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(mode === "login" ? "/api/login" : "/api/register", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen hub-lanes px-5 py-10 flex flex-col justify-center relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 right-[-5%] h-[320px] w-[320px] rounded-full blur-3xl opacity-40 anim-drift"
        style={{
          background:
            "radial-gradient(circle, rgba(200,245,66,0.3), transparent 65%)",
        }}
      />
      <div className="max-w-lg mx-auto w-full relative z-10">
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[var(--lane)] anim-lane">
          After-school arcade
        </p>
        <h1 className="display text-[clamp(3rem,12vw,5.5rem)] text-white mt-3 anim-rise">
          SCHOOL
          <br />
          GAME HUB
        </h1>
        <p className="mt-4 text-lg text-[var(--ink-dim)] max-w-md anim-rise anim-delay-1">
          Make an account, unlock the gate, then race, dive, or ante up with friends.
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-10 border border-[var(--line)] bg-[var(--panel)] backdrop-blur-md p-6 anim-rise anim-delay-2"
        >
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider ${
                mode === "register"
                  ? "bg-[var(--lane)] text-[#0a1208]"
                  : "border border-[var(--line)] text-[var(--ink-dim)]"
              }`}
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider ${
                mode === "login"
                  ? "bg-[var(--lane)] text-[#0a1208]"
                  : "border border-[var(--line)] text-[var(--ink-dim)]"
              }`}
            >
              Sign in
            </button>
          </div>

          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-dim)] mb-1">
            Username
          </label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-[var(--line)] bg-[#070b14] px-4 py-3 mb-4 outline-none focus:border-[var(--cyan)]"
            autoComplete="username"
            required
          />

          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-dim)] mb-1">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-[var(--line)] bg-[#070b14] px-4 py-3 mb-2 outline-none focus:border-[var(--cyan)]"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
          <p className="text-xs text-[var(--ink-dim)] mb-4">
            Passwords stay on the host laptop so a friend can recover theirs from you.
          </p>

          {error && (
            <p className="mb-3 text-sm font-semibold text-[var(--coral)]">{error}</p>
          )}

          <button
            disabled={busy}
            className="w-full bg-[var(--cyan)] text-[#041018] font-bold uppercase tracking-wider py-3.5 disabled:opacity-60"
          >
            {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
