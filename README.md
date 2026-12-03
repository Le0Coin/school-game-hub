# School Game Hub

Private school games hub with accounts, a shared gate password, trophies, and three real games:

1. **Polytrack** — unofficial reupload of [Kodub’s PolyTrack](https://www.kodub.com/apps/polytrack) (non-commercial, with credit; see `client/public/games/polytrack/ATTRIBUTION.txt`)
2. **Krillion** — [OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) endless practice (MIT). Every prompt has **200–600+** answers across Plankton → One in a Krillion rarities.
3. **Balatro** — [Balatro Scratch](https://scratch.mit.edu/projects/1208252788) by notchisboss1000, packaged locally (no TurboWarp tab needed). Best ante wins a trophy. Place the TurboWarp HTML pack at `data/balatro/play.html` on the host if missing.

## Quick start (your home laptop)

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3847` on the laptop.

- Port default: `3847` (`PORT`)
- Database: Cursor-hosted Postgres when published (`DATABASE_URL`); local PGlite in memory/dev when unset
- UI build output: top-level `public/` (required by Cursor/Vercel publish)
- Gate password: set `GATE_PASSWORD` in the environment, or use the one-time local secret in `data/gate.secret`
- Account usernames (not passwords) are listed in `data/passwords.txt` for host recovery notes
- Keep the Balatro pack at `data/balatro/play.html` on this laptop (published host falls back to TurboWarp embed)

## Host at home → play at school (no IP in the link)

Your laptop stays at home. Friends at school open a **hostname** URL (never your home IP).

1. Start the hub on the laptop (`npm start`) and leave it running / awake.
2. In a second terminal:

```bash
npm run share
```

3. Copy the printed `https://…` link (hostname only — IPs are scrubbed) and send that to friends.
4. Leave **both** terminals open while people play.

`npm run share` tries **ngrok → Cloudflare → localtunnel**. School WiFi often blocks some of those domains; if the link fails at school, stop it and force another provider:

```bash
SHARE_PROVIDER=ngrok npm run share
SHARE_PROVIDER=cloudflare npm run share
SHARE_PROVIDER=localtunnel npm run share
```

### Best privacy option: Tailscale Funnel

If tunnels keep getting blocked, install [Tailscale](https://tailscale.com/download) on the home laptop, then:

```bash
tailscale funnel --bg 3847
```

Share the `https://….ts.net` link it prints. Friends do **not** need Tailscale for Funnel links, and your home IP is not in the URL.

## Credits

- PolyTrack © Kodub — hosted under their Mods and Reuploads terms
- Krillion endless practice — OpenKrillion contributors (MIT)
- Balatro Scratch — fan remake by notchisboss1000 on Scratch / TurboWarp. Not affiliated with LocalThunk / Playstack.
