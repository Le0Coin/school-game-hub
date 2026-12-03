# School Game Hub

Private school games hub with accounts, a shared gate password, trophies, and three real games:

1. **Polytrack** — unofficial reupload of [Kodub’s PolyTrack](https://www.kodub.com/apps/polytrack) (non-commercial, with credit; see `client/public/games/polytrack/ATTRIBUTION.txt`)
2. **Krillion** — [OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) endless practice (MIT). Every prompt has **200–600+** answers across Plankton → One in a Krillion rarities.
3. **Balatro** — [NEW Balatro Scratch](https://scratch.mit.edu/projects/1148867458) (mod of notchisboss1000’s remake: planets, vouchers, more jokers). Served via TurboWarp embed / optional local pack at `data/balatro/play.html`. Best ante wins a trophy.

## Quick start (laptop)

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3847`

- Port default: `3847` (`PORT`)
- Database: Postgres when `DATABASE_URL` is set; otherwise PGlite under `data/pglite`
- Gate password: set `GATE_PASSWORD`, or locally a one-time secret is written to `data/gate.secret`
- UI build output: top-level `public/`

## Public host for school (Fly.io — recommended)

Cursor Public isn’t available on every account, tunnels get blocked as “Anonymous proxies,” and this needs a normal public website. **Fly.io** gives you a public `https://….fly.dev` link.

On your laptop (in this project folder):

```bash
# 1) Install flyctl: https://fly.io/docs/hands-on/install-flyctl/
fly auth signup          # or: fly auth login
fly apps create school-game-hub-leo
fly volumes create hubdata --size 1 --region lhr --yes
fly secrets set GATE_PASSWORD='pick-a-school-gate-password'
fly deploy
```

When deploy finishes, Fly prints the public URL (like `https://school-game-hub-leo.fly.dev`). Share that. No Cursor login for friends, no home IP in the link.

If the app name is taken, change `app = "..."` in `fly.toml` and use the same name in `fly apps create`.

## Credits

- PolyTrack © Kodub — hosted under their Mods and Reuploads terms
- Krillion endless practice — OpenKrillion contributors (MIT)
- Balatro Scratch — fan remake lineage from notchisboss1000 / NEW Balatro Scratch modders on Scratch / TurboWarp. Not affiliated with LocalThunk / Playstack.
