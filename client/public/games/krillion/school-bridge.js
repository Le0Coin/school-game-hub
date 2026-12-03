/**
 * School hub: auto-submit scores + in-game school leaderboard (right panel).
 */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #school-board {
      position: fixed; top: 70px; right: 10px; width: min(180px, 28vw);
      max-height: min(42vh, 320px); z-index: 30; pointer-events: auto;
      background: rgba(6, 14, 28, 0.88); border: 2px solid #3de0ff;
      box-shadow: 0 0 0 1px #ff2bd6, 0 8px 24px rgba(0,0,0,.45);
      color: #e8f7ff; font-family: VT323, ui-monospace, monospace;
      padding: 8px; display: flex; flex-direction: column; gap: 4px;
      backdrop-filter: blur(6px); overflow: hidden;
    }
    @media (max-width: 720px) {
      #school-board { width: min(150px, 32vw); top: 58px; right: 6px; max-height: 36vh; }
    }
    #school-board h2 {
      margin: 0; font-size: 13px; letter-spacing: 0.04em; color: #3de0ff;
      text-shadow: 2px 0 #ff2bd6, -1px 0 #3de0ff;
    }
    #school-board .sub { font-size: 13px; opacity: 0.75; margin: 0; }
    #school-board ol { margin: 0; padding: 0; list-style: none; overflow: auto; flex: 1; }
    #school-board li {
      display: flex; justify-content: space-between; gap: 8px;
      padding: 6px 4px; border-bottom: 1px solid rgba(61,224,255,.15);
      font-size: 13px;
    }
    #school-board li .rank { color: #ffd166; min-width: 1.5em; }
    #school-board .empty { opacity: 0.6; font-size: 14px; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("aside");
  panel.id = "school-board";
  panel.innerHTML = `
    <h2>SCHOOL BOARD</h2>
    <p class="sub">Live · auto updates</p>
    <ol id="school-board-list"><li class="empty">Loading…</li></ol>
  `;
  document.body.appendChild(panel);

  async function refresh() {
    const list = document.getElementById("school-board-list");
    if (!list) return;
    try {
      const res = await fetch("/api/kirilion/leaderboard", { credentials: "include" });
      if (!res.ok) throw new Error("board");
      const data = await res.json();
      const leaders = data.leaders || [];
      if (!leaders.length) {
        list.innerHTML = `<li class="empty">No scores yet — finish a dive.</li>`;
        return;
      }
      list.innerHTML = leaders
        .slice(0, 15)
        .map(
          (l, i) =>
            `<li><span><span class="rank">${i === 0 ? "🏆" : i + 1 + "."}</span> ${escapeHtml(
              l.username,
            )}</span><span>${l.score}</span></li>`,
        )
        .join("");
    } catch {
      list.innerHTML = `<li class="empty">Sign in via the hub to see the board.</li>`;
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }

  async function submit(score) {
    if (!Number.isFinite(score) || score <= 0) return;
    try {
      await fetch("/api/kirilion/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: Math.round(score) }),
      });
      parent.postMessage({ type: "school-score", game: "krillion", score: Math.round(score) }, "*");
      refresh();
    } catch (e) {
      console.warn("[school-bridge] submit failed", e);
    }
  }

  const KEY = "ksi:endless:history";
  let lastPosted = "";
  function checkHistory() {
    try {
      const hist = JSON.parse(localStorage.getItem(KEY) || "{}");
      const rows = Object.values(hist || {});
      if (!rows.length) return;
      const newest = rows.sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      if (!newest?.score) return;
      const tag = `${newest.date}:${newest.score}:${newest.mode || ""}`;
      if (tag === lastPosted) return;
      lastPosted = tag;
      submit(Number(newest.score));
    } catch {}
  }

  const obs = new MutationObserver(() => {
    const results = document.getElementById("results");
    if (results && !results.hidden) {
      const score = Number(document.getElementById("score")?.textContent || 0);
      if (score > 0) submit(score);
      checkHistory();
    }
  });
  obs.observe(document.documentElement, { subtree: true, attributes: true, childList: true });

  // Don't call remote /api/endless — patch statistics to local presets only
  window.addEventListener("error", () => {}, true);

  refresh();
  setInterval(refresh, 4000);
  setInterval(checkHistory, 4000);
  console.info("[school-bridge] Krillion board + auto-submit ready");
})();
