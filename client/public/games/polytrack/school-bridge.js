/**
 * School hub bridge for unofficial PolyTrack.
 * Redirects Kodub leaderboard XHR to our school API and auto-records times.
 */
(function () {
  const API = "/api/poly/v6";
  const XHR = XMLHttpRequest.prototype;
  const open = XHR.open;
  const send = XHR.send;

  function rewrite(url) {
    try {
      const u = new URL(url, location.href);
      if (u.hostname !== "vps.kodub.com") return null;
      if (u.pathname.includes("/leaderboardUserEntry")) {
        return API + "/leaderboardUserEntry" + u.search;
      }
      if (u.pathname.endsWith("/leaderboard") || u.pathname.includes("/leaderboard")) {
        return API + "/leaderboard" + u.search;
      }
      return null;
    } catch {
      return null;
    }
  }

  XHR.open = function (method, url, ...rest) {
    this.__schoolUrl = rewrite(String(url));
    this.__schoolMethod = String(method || "GET").toUpperCase();
    const target = this.__schoolUrl || url;
    return open.call(this, method, target, ...rest);
  };

  XHR.send = function (body) {
    if (this.__schoolUrl && this.__schoolMethod === "POST" && typeof body === "string") {
      // Also notify parent shell for trophy refresh
      try {
        parent.postMessage({ type: "school-poly-submit", body }, "*");
      } catch {}
    }
    return send.call(this, body);
  };

  // Hide / soften the "unofficial" leaderboard dead-end by ensuring our API answers.
  console.info("[school-bridge] PolyTrack school leaderboard active");
})();
