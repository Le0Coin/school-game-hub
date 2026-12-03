import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";

type User = { id: number; username: string };

type AuthState = {
  user: User | null;
  gate: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [gate, setGate] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await api<{ user: User | null; gate: boolean }>("/api/me");
    setUser(data.user);
    setGate(data.gate);
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => {
        setUser(null);
        setGate(false);
      })
      .finally(() => setLoading(false));
  }, [refresh]);

  const logout = useCallback(async () => {
    await api("/api/logout", { method: "POST", body: "{}" });
    setUser(null);
    setGate(false);
  }, []);

  const value = useMemo(
    () => ({ user, gate, loading, refresh, logout }),
    [user, gate, loading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside provider");
  return ctx;
}
