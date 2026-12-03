# School Game Hub

Private school games hub with accounts, a shared gate password, trophies, and three real games:

1. **Polytrack** — unofficial reupload of [Kodub’s PolyTrack](https://www.kodub.com/apps/polytrack) (non-commercial, with credit; see `client/public/games/polytrack/ATTRIBUTION.txt`)
2. **Krillion** — [OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) endless practice (MIT), unlimited runs
3. **Balatro** — [Browslatro](https://github.com/oreoshake-s-team/browslatro) open-source Balatro remake (MIT). Best ante wins a trophy.

## Quick start

```bash
npm install
cd client && npm install && cd ..
npm run build
npm start
```

Open `http://localhost:3847`

- Gate password default: `yes opener let me play` (`GATE_PASSWORD`)
- Port default: `3847` (`PORT`)
- Password recovery file on the host: `data/passwords.txt`

## Temporary Cloudflare tunnel

```bash
npm run tunnel
```

## Credits

- PolyTrack © Kodub — hosted under their Mods and Reuploads terms
- Krillion endless practice — OpenKrillion contributors (MIT)
- Browslatro — Neil Matatall / oreoshake-s-team (MIT). Not affiliated with LocalThunk / Playstack / Balatro.
