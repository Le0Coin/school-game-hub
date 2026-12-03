/**
 * School hub bridge for Open Poker (Balatro clone).
 * Score = ante * 10000 + money. Polls the game snapshot API.
 */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #school-board {
      position: fixed; top: 12px; right: 12px; width: min(240px, 30vw);
      max-height: min(46vh, 420px); z-index: 9999; pointer-events: auto;
      background: rgba(28, 16, 12, 0.92); border: 3px solid #c47a3a;
      box-shadow: 0 0 0 2px #1a0e08, 0 10px 28px rgba(0,0,0,.55);
      color: #ffe7a8; font-family: ui-monospace, monospace;
      padding: 10px; display: flex; flex-direction: column; gap: 6px;
      overflow: auto; border-radius: 10px;
    }
    #school-board h2 {
      margin: 0; font-size: 16px; letter-spacing: 0.06em; color: #ff9f43;
      text-transform: uppercase;
    }
    #school-board .sub { margin: 0; font-size: 11px; opacity: 0.75; }
    #school-board ol { margin: 0; padding: 0; list-style: none; }
    #school-board li {
      display: flex; justify-content: space-between; gap: 8px;
      padding: 5px 2px; border-bottom: 1px solid rgba(196,122,58,.25); font-size: 13px;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("aside");
  panel.id = "school-board";
  panel.innerHTML = `
    <h2>School Board</h2>
    <p class="sub">Best ante · auto updates</p>
    <ol id="school-board-list"><li>Loading…</li></ol>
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
        list.innerHTML = "<li>No runs yet — clear a blind.</li>";
        return;
      }
      list.innerHTML = leaders
        .slice(0, 12)
        .map(
          (l, i) =>
            `<li><span>${i === 0 ? "🏆" : i + 1 + "."} ${escapeHtml(l.username)}</span><span>${formatScore(
              l.score,
            )}</span></li>`,
        )
        .join("");
    } catch {
      list.innerHTML = "<li>Hub login required</li>";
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

  refresh();
  setInterval(check, 4000);
  setInterval(refresh, 4000);
  console.info("[school-bridge] Open Poker board + auto-submit ready");
})();
