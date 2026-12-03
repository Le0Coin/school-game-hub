/**
 * Compact SCHOOL BOARD for Scratch Balatro (Krillion-style, small).
 * Score from ante proxy: use elapsed play time buckets? Better: track via
 * TurboWarp cloud is unavailable cross-origin. Use manual ante reports from
 * localStorage key written when possible, else poll parent?score messages.
 *
 * Cross-origin iframe can't read Scratch vars — submit best round chips via
 * a small "SAVE SCORE" control on the board, plus auto-bump from stored best.
 */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #school-board {
      position: fixed; top: 10px; right: 10px; width: min(170px, 28vw);
      max-height: min(38vh, 280px); z-index: 9999; pointer-events: auto;
      background: rgba(6, 14, 28, 0.9); border: 2px solid #3de0ff;
      box-shadow: 0 0 0 1px #ff2bd6, 0 8px 20px rgba(0,0,0,.45);
      color: #e8f7ff; font-family: ui-monospace, monospace;
      padding: 8px; display: flex; flex-direction: column; gap: 4px;
      border-radius: 8px; overflow: hidden;
    }
    #school-board h2 {
      margin: 0; font-size: 15px; color: #3de0ff;
      text-shadow: 2px 0 #ff2bd6, -1px 0 #3de0ff;
    }
    #school-board .sub { margin: 0; font-size: 11px; opacity: .7; }
    #school-board ol { margin: 0; padding: 0; list-style: none; overflow: auto; flex: 1; }
    #school-board li {
      display: flex; justify-content: space-between; gap: 6px;
      padding: 3px 0; border-bottom: 1px solid rgba(61,224,255,.15); font-size: 12px;
    }
    #school-board .rank { color: #ffd166; }
    #school-board .row { display: flex; gap: 4px; margin-top: 4px; }
    #school-board input {
      flex: 1; min-width: 0; background: #0b1524; color: #e8f7ff;
      border: 1px solid #3de0ff; border-radius: 4px; padding: 4px 6px; font-size: 12px;
    }
    #school-board button {
      background: #3de0ff; color: #06101c; border: 0; border-radius: 4px;
      font-weight: 700; font-size: 11px; padding: 4px 6px; cursor: pointer;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("aside");
  panel.id = "school-board";
  panel.innerHTML = `
    <h2>SCHOOL BOARD</h2>
    <p class="sub">Best ante · #1 = trophy</p>
    <ol id="school-board-list"><li>Loading…</li></ol>
    <div class="row">
      <input id="school-ante" type="number" min="1" max="39" step="1" placeholder="Ante" />
      <button id="school-save" type="button">SAVE</button>
    </div>
  `;
  document.body.appendChild(panel);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }
  function formatScore(score) {
    const ante = Math.floor(Number(score) / 10000) || Number(score);
    return `A${ante}`;
  }

  async function refresh() {
    const list = document.getElementById("school-board-list");
    if (!list) return;
    try {
      const res = await fetch("/api/balatro/leaderboard", { credentials: "include" });
      const data = await res.json();
      const leaders = data.leaders || [];
      list.innerHTML = leaders.length
        ? leaders
            .slice(0, 10)
            .map(
              (l, i) =>
                `<li><span><span class="rank">${i === 0 ? "🏆" : i + 1 + "."}</span> ${escapeHtml(
                  l.username,
                )}</span><span>${formatScore(l.score)}</span></li>`,
            )
            .join("")
        : "<li>No scores yet</li>";
    } catch {
      list.innerHTML = "<li>Hub login needed</li>";
    }
  }

  async function submitAnte(ante) {
    const a = Math.round(Number(ante));
    if (!Number.isFinite(a) || a < 1 || a > 100) return;
    const score = a * 10000;
    try {
      await fetch("/api/balatro/submit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score }),
      });
      parent.postMessage({ type: "school-score", game: "balatro", score }, "*");
      try {
        localStorage.setItem("school:balatro:bestAnte", String(a));
      } catch {}
      refresh();
    } catch (e) {
      console.warn(e);
    }
  }

  document.getElementById("school-save").addEventListener("click", () => {
    submitAnte(document.getElementById("school-ante").value);
  });

  // Restore last saved ante into the field
  try {
    const best = localStorage.getItem("school:balatro:bestAnte");
    if (best) document.getElementById("school-ante").value = best;
  } catch {}

  refresh();
  setInterval(refresh, 5000);
  console.info("[school-bridge] Scratch Balatro compact board ready");
})();
