/**
 * iPad / touch controls + auto kill submit for Oneshot Royale.
 */
(function () {
  function $(id) {
    return document.getElementById(id);
  }

  // Hide "needs keyboard" note — we add touch UI instead
  const note = $("touchnote");
  if (note) note.classList.add("hidden");

  // Krillion-style kill board — right side, above touch controls
  const boardStyle = document.createElement("style");
  boardStyle.textContent = `
    #school-kill-board {
      position: fixed; top: 56px; right: 12px; bottom: auto; width: min(260px, 34vw);
      max-height: min(48vh, 420px); z-index: 35;
      background: rgba(6,14,28,.9); border: 2px solid #3de0ff;
      box-shadow: 0 0 0 1px #ff2bd6, 0 12px 40px rgba(0,0,0,.45);
      color: #e8f7ff; padding: 12px; font-family: ui-monospace, monospace; overflow: auto;
    }
    #school-kill-board h2 {
      margin: 0 0 4px; font-size: 20px; color: #3de0ff;
      text-shadow: 2px 0 #ff2bd6, -1px 0 #3de0ff;
    }
    #school-kill-board .sub { margin: 0 0 8px; font-size: 12px; opacity: .7; }
    #school-kill-board ol { margin: 0; padding: 0; }
    #school-kill-board li {
      display: flex; justify-content: space-between; gap: 8px; padding: 6px 0;
      border-bottom: 1px solid rgba(61,224,255,.15); list-style: none; font-size: 15px;
    }
  `;
  document.head.appendChild(boardStyle);
  const board = document.createElement("aside");
  board.id = "school-kill-board";
  board.innerHTML = `<h2>KILL BOARD</h2><p class="sub">Live · auto updates</p><ol id="school-kill-list"><li>Loading…</li></ol>`;
  document.body.appendChild(board);
  async function refreshKills() {
    const list = document.getElementById("school-kill-list");
    if (!list) return;
    try {
      const res = await fetch("/api/fortnite/leaderboard", { credentials: "include" });
      const data = await res.json();
      const leaders = data.leaders || [];
      list.innerHTML = leaders.length
        ? leaders
            .slice(0, 12)
            .map(
              (l, i) =>
                `<li><span>${i === 0 ? "🏆" : i + 1 + "."} ${l.username}</span><span>${l.kills} K</span></li>`,
            )
            .join("")
        : "<li>No kills yet.</li>";
    } catch {
      list.innerHTML = "<li>Hub login required</li>";
    }
  }
  refreshKills();
  setInterval(refreshKills, 4000);

  const style = document.createElement("style");
  style.textContent = `
    #school-touch {
      position: fixed; inset: 0; pointer-events: none; z-index: 40;
      touch-action: none; user-select: none; -webkit-user-select: none;
    }
    #school-touch .stick {
      pointer-events: auto; position: absolute; width: 128px; height: 128px;
      border-radius: 999px; background: rgba(0,0,0,.28); border: 2px solid rgba(255,255,255,.35);
      bottom: 28px;
    }
    #school-touch .stick.move { left: 22px; }
    #school-touch .stick.look { right: 22px; bottom: 150px; }
    #school-touch .knob {
      position: absolute; width: 54px; height: 54px; border-radius: 999px;
      background: rgba(255,255,255,.78); left: 50%; top: 50%;
      transform: translate(-50%,-50%);
    }
    #school-touch .fire {
      pointer-events: auto; position: absolute; right: 28px; bottom: 28px;
      width: 88px; height: 88px; border-radius: 999px; border: 0;
      background: #e63946; color: #fff; font-weight: 900; font-size: 16px;
      box-shadow: 0 8px 24px rgba(0,0,0,.35);
    }
    #school-touch .jump {
      pointer-events: auto; position: absolute; right: 130px; bottom: 42px;
      width: 64px; height: 64px; border-radius: 999px; border: 0;
      background: rgba(255,255,255,.85); color: #111; font-weight: 800;
    }
    @media (pointer: fine) {
      #school-touch { display: none; }
    }
  `;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "school-touch";
  root.innerHTML = `
    <div class="stick move" data-stick="move"><div class="knob"></div></div>
    <div class="stick look" data-stick="look"><div class="knob"></div></div>
    <button class="jump" type="button">JUMP</button>
    <button class="fire" type="button">FIRE</button>
  `;
  document.body.appendChild(root);

  function bindStick(el, onChange) {
    const knob = el.querySelector(".knob");
    let pid = null;
    function update(x, y) {
      const r = el.getBoundingClientRect();
      let dx = (x - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (y - (r.top + r.height / 2)) / (r.height / 2);
      const m = Math.hypot(dx, dy) || 1;
      if (m > 1) {
        dx /= m;
        dy /= m;
      }
      knob.style.transform = `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
      onChange(dx, dy);
    }
    el.addEventListener(
      "pointerdown",
      (e) => {
        pid = e.pointerId;
        el.setPointerCapture(pid);
        update(e.clientX, e.clientY);
        e.preventDefault();
      },
      { passive: false },
    );
    el.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      update(e.clientX, e.clientY);
    });
    function end(e) {
      if (e.pointerId !== pid) return;
      pid = null;
      knob.style.transform = "translate(-50%,-50%)";
      onChange(0, 0);
    }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  const moveKeys = { x: 0, y: 0 };
  bindStick(root.querySelector(".stick.move"), (x, y) => {
    moveKeys.x = x;
    moveKeys.y = -y; // up = forward
  });
  bindStick(root.querySelector(".stick.look"), (x, y) => {
    const api = window.__osr;
    if (!api) return;
    // inject look deltas each frame via mouse.dx/dy
    api.mouse.dx += x * 18;
    api.mouse.dy += y * 14;
    api.setLocked(true);
  });

  // Fake WASD from left stick every frame
  setInterval(() => {
    const api = window.__osr;
    if (!api) return;
    const k = api.keys;
    const dead = 0.25;
    if (moveKeys.y > dead) k.add("KeyW");
    else k.delete("KeyW");
    if (moveKeys.y < -dead) k.add("KeyS");
    else k.delete("KeyS");
    if (moveKeys.x < -dead) k.add("KeyA");
    else k.delete("KeyA");
    if (moveKeys.x > dead) k.add("KeyD");
    else k.delete("KeyD");
  }, 16);

  root.querySelector(".fire").addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      const api = window.__osr;
      if (!api) return;
      api.mouse.l = true;
      api.mouse.lPressed = true;
      api.setLocked(true);
    },
    { passive: false },
  );
  root.querySelector(".fire").addEventListener("pointerup", () => {
    const api = window.__osr;
    if (api) api.mouse.l = false;
  });
  root.querySelector(".jump").addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      const api = window.__osr;
      if (!api) return;
      api.keys.add("Space");
      setTimeout(() => api.keys.delete("Space"), 120);
      api.setLocked(true);
    },
    { passive: false },
  );

  // Auto-submit kills when match ends
  let lastPhase = "";
  setInterval(async () => {
    const api = window.__osr;
    if (!api?.G) return;
    const phase = api.G.phase;
    if (phase === "end" && lastPhase !== "end") {
      const kills = api.G.player?.kills || 0;
      try {
        await fetch("/api/fortnite/submit", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kills }),
        });
        parent.postMessage({ type: "school-score", game: "fortnite", kills }, "*");
      } catch (e) {
        console.warn("[school-touch] kill submit failed", e);
      }
    }
    lastPhase = phase;
  }, 500);

  console.info("[school-touch] iPad controls + auto kills active");
})();
