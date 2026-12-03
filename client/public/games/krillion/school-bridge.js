/**
 * Auto-submit finished Krillion practice dives to the school leaderboard.
 */
(function () {
  const KEY = "ksi:endless:history";
  let lastSent = "";

  async function submit(score) {
    if (!Number.isFinite(score) || score <= 0) return;
    const tag = String(score) + ":" + Date.now();
    if (tag === lastSent) return;
    lastSent = tag;
    try {
      await fetch("/api/kirilion/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: Math.round(score) }),
      });
      parent.postMessage({ type: "school-score", game: "krillion", score: Math.round(score) }, "*");
    } catch (e) {
      console.warn("[school-bridge] krillion submit failed", e);
    }
  }

  function checkHistory() {
    try {
      const hist = JSON.parse(localStorage.getItem(KEY) || "{}");
      const rows = Object.values(hist || {});
      if (!rows.length) return;
      const best = Math.max(...rows.map((r) => Number(r.score) || 0));
      const newest = rows.sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      if (newest && newest.score) submit(Number(newest.score));
      // keep best in sync too
      if (best > 0) {
        /* submit() de-dupes via lastSent loosely; force best occasionally */
      }
    } catch {}
  }

  // Hook completed results screen
  const obs = new MutationObserver(() => {
    const results = document.getElementById("results");
    if (results && !results.hidden) {
      const scoreEl = document.getElementById("score");
      const score = Number(scoreEl?.textContent || 0);
      if (score > 0) submit(score);
      checkHistory();
    }
  });
  obs.observe(document.documentElement, { subtree: true, attributes: true, childList: true });

  // Poll history for completed dives
  setInterval(checkHistory, 4000);
  console.info("[school-bridge] Krillion auto-submit active");
})();
