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
    <div className="min-h-screen px-5 py-10 flex flex-col justify-center">
      <div className="max-w-lg mx-auto w-full">
        <p className="display text-5xl sm:text-6xl leading-none text-[var(--moss-deep)] anim-rise">
          School
          <br />
          Game Hub
        </p>
        <p className="mt-4 text-lg text-[var(--moss)] max-w-md anim-rise anim-delay-1">
          Make an account, unlock the gate, then pick Polytrack, Kirilion, or Dropzone
          FFA with your friends.
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-10 rounded-3xl bg-white/70 backdrop-blur border border-[var(--line)] p-6 shadow-[var(--shadow)] anim-rise anim-delay-2"
        >
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 rounded-xl py-2.5 font-semibold ${
                mode === "register"
                  ? "bg-[var(--moss)] text-white"
                  : "bg-[var(--foam)] text-[var(--moss-deep)]"
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 rounded-xl py-2.5 font-semibold ${
                mode === "login"
                  ? "bg-[var(--moss)] text-white"
                  : "bg-[var(--foam)] text-[var(--moss-deep)]"
              }`}
            >
              Sign in
            </button>
          </div>

          <label className="block text-sm font-semibold mb-1">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 mb-4 outline-none focus:ring-2 focus:ring-[var(--sky)]"
            autoComplete="username"
            required
          />

          <label className="block text-sm font-semibold mb-1">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 mb-2 outline-none focus:ring-2 focus:ring-[var(--sky)]"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
          <p className="text-xs text-[var(--moss)] mb-4">
            Passwords are saved on the host laptop so a friend can recover theirs from
            you.
          </p>

          {error && (
            <p className="mb-3 text-sm font-semibold text-[var(--coral)]">{error}</p>
          )}

          <button
            disabled={busy}
            className="w-full rounded-xl bg-[var(--amber)] text-[var(--ink)] font-bold py-3.5 anim-glow disabled:opacity-60"
          >
            {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
