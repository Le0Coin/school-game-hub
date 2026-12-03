# School Game Hub

Private school games hub with accounts, a shared gate password, trophies, and three real games:

1. **Polytrack** — unofficial reupload of [Kodub’s PolyTrack](https://www.kodub.com/apps/polytrack) (non-commercial, with credit; see `client/public/games/polytrack/ATTRIBUTION.txt`)
2. **Krillion** — [OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) endless practice (MIT). Every prompt has **200–600+** answers across Plankton → One in a Krillion rarities.
3. **Balatro** — [Balatro Scratch](https://scratch.mit.edu/projects/1208252788) by notchisboss1000, packaged locally (no TurboWarp tab needed). Best ante wins a trophy. Place the TurboWarp HTML pack at `data/balatro/play.html` on the host if missing.

## Quick start

```bash
npm install
cd client && npm install && cd ..
npm run build
npm start
```

Open `http://localhost:3847`

- Port default: `3847` (`PORT`)
- Gate password: set `GATE_PASSWORD` in the environment (required when published). Locally, a one-time secret is written to `data/gate.secret` if unset.
- Account usernames (not passwords) are listed in `data/passwords.txt` for host recovery notes.

## Temporary Cloudflare tunnel

```bash
npm run tunnel
```

## Credits

- PolyTrack © Kodub — hosted under their Mods and Reuploads terms
- Krillion endless practice — OpenKrillion contributors (MIT)
- Balatro Scratch — fan remake by notchisboss1000 on Scratch / TurboWarp. Not affiliated with LocalThunk / Playstack.
