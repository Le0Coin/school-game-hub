/**
 * School hub bridge for Browslatro — live board + auto-submit best ante.
 * Score = ante * 10000 + money so higher ante always ranks first.
 */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #school-board {
      position: fixed; top: 64px; right: 12px; width: min(260px, 34vw);
      max-height: min(52vh, 480px); z-index: 9999; pointer-events: auto;
      background: rgba(18, 12, 28, 0.92); border: 2px solid #ff9f43;
      box-shadow: 0 0 0 1px #fd79a8, 0 12px 40px rgba(0,0,0,.5);
      color: #ffeaa7; font-family: ui-monospace, monospace;
      padding: 12px; display: flex; flex-direction: column; gap: 6px;
      overflow: auto; backdrop-filter: blur(6px);
    }
    #school-board h2 {
      margin: 0; font-size: 18px; letter-spacing: 0.04em; color: #ff9f43;
      text-shadow: 2px 0 #fd79a8;
    }
    #school-board .sub { margin: 0; font-size: 12px; opacity: 0.75; }
    #school-board ol { margin: 0; padding: 0; list-style: none; }
    #school-board li {
      display: flex; justify-content: space-between; gap: 8px;
      padding: 6px 2px; border-bottom: 1px solid rgba(255,159,67,.2); font-size: 14px;
    }
    #school-board .rank { color: #ffeaa7; min-width: 1.4em; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("aside");
  panel.id = "school-board";
  panel.innerHTML = `
    <h2>SCHOOL BOARD</h2>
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
        list.innerHTML = "<li>No runs yet — beat an ante.</li>";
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

  function readRunScore() {
    try {
      const raw = localStorage.getItem("browslatro:run:v1");
      if (!raw) return 0;
      const snap = JSON.parse(raw);
      const state = snap?.state || {};
      const ante = Number(state.ante) || 0;
      const money = Math.max(0, Math.min(9999, Number(state.money) || 0));
      if (ante < 1) return 0;
      return ante * 10000 + money;
    } catch {
      return 0;
    }
  }

  function check() {
    const score = readRunScore();
    if (score > 0) submit(score);
  }

  const origSet = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (key, value) {
    origSet(key, value);
    if (key === "browslatro:run:v1") check();
  };

  refresh();
  setInterval(check, 5000);
  setInterval(refresh, 4000);
  console.info("[school-bridge] Browslatro board + auto-submit ready");
})();
