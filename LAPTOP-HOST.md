# School Game Hub — laptop host

## Start hosting (same Wi‑Fi / hotspot)

1. Unzip anywhere.
2. Double-click **`HOST.bat`**.
3. Browser opens `http://localhost:3847`.
4. Friends on the same Wi‑Fi/hotspot use the `http://YOUR-IP:3847` lines printed in the window.
5. Gate password after sign in/up: **`StJames`**

Leave the black window open.

## Public from home (other networks)

1. Double-click **`HOST-PUBLIC.bat`** on the home laptop.
2. Keep both windows open (hub + tunnel).
3. Share the **https://…** link it prints (not your home IP).
4. Gate password: **`StJames`**

It tries ngrok → Cloudflare → localtunnel. School WiFi often blocks Cloudflare; install [ngrok](https://ngrok.com/download) on PATH if you need a different domain. Laptop must stay awake and online.

## Forgotten passwords

Open folder **`passwords-usernames`** → **`accounts.txt`**.

Every account created/logged-in on this laptop is listed as:

`username | password`

(plain text, host laptop only — do not share that folder).

## Games

Polytrack · Krillion · Balatro (offline) · Pong (AI / same device / online rooms)

Phones/iPads: hub is mobile-friendly; Pong supports drag/tap; Polytrack/Krillion get on-screen keys on small screens; Balatro Scratch pack supports tap/drag on the stage.
