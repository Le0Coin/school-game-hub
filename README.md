# School Game Hub

Private school games hub with accounts, a shared gate password, trophies, and three games:

1. **Polytrack** — low-poly time-trial racing, per-track leaderboards, 1 trophy per track record
2. **Kirilion** — endless neon flyer, unlimited runs, best score trophy
3. **Dropzone FFA** — never-ending free-for-all (mobile joysticks), kill leaderboard + trophy

## Quick start (dev)

```bash
npm install
cd client && npm install && cd ..
npm run build
npm start
```

Open `http://localhost:3847`

Or live reload:

```bash
npm run dev
```

- App/API: `http://localhost:3847` (production build) or client Vite on `5174` while developing
- Gate password default: `yes opener let me play` (override with `GATE_PASSWORD`)
- Port default: `3847` (override with `PORT`)

## Temporary Cloudflare tunnel

With the server running:

```bash
npm run tunnel
```

Share the `*.trycloudflare.com` URL. This is temporary — fine for testing.

## Password recovery (on the host laptop)

Account passwords are stored in local SQLite and also mirrored to:

`data/passwords.txt`

So you can look up a friend’s password if they forget it.

## Later: laptop auto-host pack

After you approve this test build, we’ll add a one-click laptop pack that starts the server (and optionally a tunnel) so people can join from other Wi‑Fi networks.
