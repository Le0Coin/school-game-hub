import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

export function GateScreen() {
  const { user, refresh, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/gate", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wrong password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen hub-lanes px-5 py-10 flex flex-col justify-center">
      <div className="max-w-md mx-auto w-full">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--ink-dim)]">
          Signed in as {user?.username}
        </p>
        <h1 className="display text-4xl sm:text-5xl mt-2 text-white anim-rise">
          School gate
        </h1>
        <p className="mt-3 text-[var(--ink-dim)] anim-rise anim-delay-1">
          Enter the shared opener password to unlock the games.
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-8 border border-[var(--line)] bg-[var(--panel)] backdrop-blur-md p-6 anim-rise anim-delay-2"
        >
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-dim)] mb-1">
            Gate password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-[var(--line)] bg-[#070b14] px-4 py-3 mb-4 outline-none focus:border-[var(--lane)]"
            placeholder="Ask the host for today’s gate password"
            required
          />
          {error && (
            <p className="mb-3 text-sm font-semibold text-[var(--coral)]">{error}</p>
          )}
          <button
            disabled={busy}
            className="w-full bg-[var(--lane)] text-[#0a1208] font-bold uppercase tracking-wider py-3.5"
          >
            {busy ? "Checking…" : "Let me play"}
          </button>
        </form>

        <button
          onClick={() => logout()}
          className="mt-6 text-sm font-semibold text-[var(--ink-dim)] underline"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
