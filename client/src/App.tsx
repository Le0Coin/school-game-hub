import { useAuth } from "./lib/auth";
import { AuthScreen } from "./pages/AuthScreen";
import { GateScreen } from "./pages/GateScreen";
import { HubScreen } from "./pages/HubScreen";
import { PolytrackPage } from "./games/polytrack/PolytrackPage";
import { KirilionPage } from "./games/kirilion/KirilionPage";
import { BalatroPage } from "./games/balatro/BalatroPage";
import { PongPage } from "./games/pong/PongPage";
import { useEffect, useState } from "react";

type Route = "hub" | "polytrack" | "kirilion" | "balatro" | "pong";

function routeFromHash(): Route {
  const h = location.hash.replace("#", "");
  if (h === "polytrack" || h === "kirilion" || h === "balatro" || h === "pong" || h === "ping") {
    return h === "ping" ? "pong" : h;
  }
  return "hub";
}

export default function App() {
  const { user, gate, loading } = useAuth();
  const [route, setRoute] = useState<Route>(routeFromHash);

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--void)]">
        <p className="display text-2xl text-[var(--lane)]">Loading hub…</p>
      </div>
    );
  }

  if (!user) return <AuthScreen />;
  if (!gate) return <GateScreen />;

  if (route === "polytrack") return <PolytrackPage />;
  if (route === "kirilion") return <KirilionPage />;
  if (route === "balatro") return <BalatroPage />;
  if (route === "pong") return <PongPage />;
  return <HubScreen />;
}
