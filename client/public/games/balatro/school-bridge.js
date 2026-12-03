/**
 * School hub bridge — Krillion-style SCHOOL BOARD + ante high scores.
 * #1 on this board awards 1 trophy (same rule as Krillion).
 */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #school-board {
      position: fixed; top: 96px; right: 12px; bottom: 120px; width: min(260px, 30vw);
      z-index: 90; pointer-events: auto;
      background: rgba(6, 14, 28, 0.88); border: 2px solid #3de0ff;
      box-shadow: 0 0 0 1px #ff2bd6, 0 12px 40px rgba(0,0,0,.45);
      color: #e8f7ff; font-family: VT323, ui-monospace, monospace;
      padding: 12px; display: flex; flex-direction: column; gap: 8px;
      backdrop-filter: blur(6px);
    }
    @media (max-width: 720px) {
      #school-board { width: min(42vw, 200px); top: 64px; bottom: 110px; right: 8px; }
    }
    #school-board h2 {
      margin: 0; font-size: 22px; letter-spacing: 0.04em; color: #3de0ff;
      text-shadow: 2px 0 #ff2bd6, -1px 0 #3de0ff;
    }
    #school-board .sub { font-size: 13px; opacity: 0.75; margin: 0; }
    #school-board ol { margin: 0; padding: 0; list-style: none; overflow: auto; flex: 1; }
    #school-board li {
      display: flex; justify-content: space-between; gap: 8px;
      padding: 6px 4px; border-bottom: 1px solid rgba(61,224,255,.15);
      font-size: 16px;
    }
    #school-board li .rank { color: #ffd166; min-width: 1.5em; display: inline-block; }
    #school-board .empty { opacity: 0.6; font-size: 14px; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("aside");
  panel.id = "school-board";
  panel.innerHTML = `
    <h2>SCHOOL BOARD</h2>
    <p class="sub">Live high scores · auto updates</p>
    <ol id="school-board-list"><li class="empty">Loading…</li></ol>
  `;
  document.body.appendChild(panel);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }

  function formatScore(score) {
    const ante = Math.floor(Number(score) / 10000);
    const money = Number(score) % 10000;
    return `A${ante} · $${money}`;
  }

  async function refresh() {
    const list = document.getElementById("school-board-list");
    if (!list) return;
    try {
      const res = await fetch("/api/balatro/leaderboard", { credentials: "include" });
      if (!res.ok) throw new Error("board");
      const data = await res.json();
      const leaders = data.leaders || [];
      if (!leaders.length) {
        list.innerHTML = `<li class="empty">No scores yet — clear a blind.</li>`;
        return;
      }
      list.innerHTML = leaders
        .slice(0, 15)
        .map(
          (l, i) =>
            `<li><span><span class="rank">${i === 0 ? "🏆" : i + 1 + "."}</span> ${escapeHtml(
              l.username,
            )}</span><span>${formatScore(l.score)}</span></li>`,
        )
        .join("");
    } catch {
      list.innerHTML = `<li class="empty">Sign in via the hub to see the board.</li>`;
    }
  }

  let lastPosted = 0;
  async function submit(score) {
    if (!Number.isFinite(score) || score <= 0) return;
    if (score <= lastPosted) return;
    lastPosted = score;
    try {
      await fetch("/api/balatro/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: Math.round(score) }),
      });
      parent.postMessage({ type: "school-score", game: "balatro", score: Math.round(score) }, "*");
      refresh();
    } catch (e) {
      console.warn("[school-bridge] balatro submit failed", e);
    }
  }

  function readScore() {
    try {
      const api = window.__OPEN_POKER_TEST__;
      if (!api || !api.snapshot) return 0;
      const snap = api.snapshot();
      const ante = Number(snap && snap.ante) || 0;
      const money = Math.max(0, Math.min(9999, Number(snap && snap.money) || 0));
      if (ante < 1) return 0;
      return ante * 10000 + money;
    } catch (e) {
      return 0;
    }
  }

  function check() {
    const score = readScore();
    if (score > 0) submit(score);
  }

  // Inject script tag if missing
  refresh();
  setInterval(check, 4000);
  setInterval(refresh, 4000);
  console.info("[school-bridge] Balatro SCHOOL BOARD ready (Krillion-style)");
})();
