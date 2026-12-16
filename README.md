# DEMAIN — a pixel-art time capsule

> **Seal it. Forget it. Relive it.**

DEMAIN is a pixel-art-inspired web app for sending messages into the future. Pick an emotion-based theme, write a message, choose an emoji, name a recipient and an opening date and time, then seal it. When the moment arrives, the recipient gets an email with a link to a flip-open postcard that reveals the message.

**Live demo:** <https://demain.onrender.com>
**Demo note:** this runs on a free hosting tier. It can take about a minute to wake up after being idle, and **accounts and capsules reset whenever the server sleeps or restarts.** If a login suddenly fails, just register again.

## Features

- Account registration and login (bcrypt-hashed passwords, JWT sessions)
- Four visual themes: **Sky Letters**, **Midnight Echoes**, **Velvet Rain**, **Strawberry Memories**
- Lined-paper postcard editor with an emoji picker
- Schedule delivery for any future date and time (stored in UTC, entered in local time)
- Automatic email delivery when a capsule unlocks
- Flip-card reveal page for recipients; unlocked capsules can also be opened from "My Capsules"
- Responsive layouts, keyboard-accessible controls, and a retro DEMAIN.EXE-style popup

## Tech stack

| Layer | Tools |
|---|---|
| Front end | HTML, CSS (shared `base.css` + per-page styles), vanilla JavaScript |
| Back end | Node.js, Express 4 |
| Database | SQLite via Node's built-in `node:sqlite` (no native build step) |
| Auth | `bcryptjs`, `jsonwebtoken` |
| Scheduling | `node-cron` (checks every minute) |
| Email | Brevo web API (free hosting) or SMTP through `nodemailer` (local/paid) |
| Hardening | `helmet`, `express-rate-limit`, input validation, HTML escaping |

## How it works

1. A user registers and logs in. The browser keeps a signed token and sends it with each API call.
2. They pick a theme and write a message. The draft stays in the browser until they enter the recipient and opening time.
3. The server validates everything again (email format, future date, length limits) and stores the capsule with a random private link token.
4. A scheduler runs every minute. For each capsule whose time has passed, it **claims** the row first (so it can never send twice), emails the recipient, then marks it sent. Failed sends are retried on the next tick.
5. The recipient opens the link, and the reveal page loads the message from the server — but only once the capsule has unlocked.

### Design decisions

- **Messages stay hidden until unlock.** The capsule list endpoint never returns message text, and the reveal endpoint refuses to answer before the opening time.
- **Unguessable reveal links.** Each capsule has its own 128-bit random token.
- **Claim-before-send.** The status change from `sealed` to `sending` is an atomic update, which prevents duplicate emails.
- **No native modules.** Using `node:sqlite` avoids compiler toolchains on Windows and on hosts.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/register` | — | Create an account |
| POST | `/api/login` | — | Log in, returns a token |
| GET | `/api/capsules` | Bearer token | List your capsules (no message text) |
| POST | `/api/capsules` | Bearer token | Create a capsule |
| GET | `/api/capsule/:token` | — | Reveal a capsule (only after it unlocks) |
| GET | `/health` | — | Health check |

## Project structure

```
demain/
├── html/          pages (index, login, register, main, theme, postcard, details, mycapsules, capsule, goodbye)
├── css/           base.css + one stylesheet per page
├── javascript/    common.js (API helper, popup) + one script per page
├── images/  fonts/
└── server/
    ├── server.js          API, scheduler, email, static file serving
    ├── package.json
    ├── .env.example
    ├── test-email.js      sends one test email and explains failures
    └── check-assets.js    lists missing or mis-capitalised images/fonts
```

## Run it locally

Requires **Node.js 22.5 or newer**.

```bash
cd server
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env
# edit .env (see below), then:
npm start
```

Open <http://localhost:3000>.

Useful helpers:

```bash
node server/check-assets.js                 # from the project root: verify images and fonts
node server/test-email.js you@example.com   # from /server: test your email settings
```

## Environment variables

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Long random string used to sign logins (the server refuses to start without a real one) |
| `BASE_URL` | Public address used in email links (defaults to Render's URL when deployed there) |
| `BREVO_API_KEY` | Send email through Brevo's web API (use this on hosts that block SMTP) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP settings, used when `BREVO_API_KEY` is not set |
| `MAIL_FROM` | Sender, e.g. `DEMAIN <you@gmail.com>` (must be a verified sender in Brevo) |
| `DB_PATH` | Optional path for the SQLite file (point at a persistent disk in production) |
| `NODE_ENV` | `production` when deployed |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deployment

Deployed on **Render** (free web service) with **Brevo** for email:

- Build command: `cd server && npm install`
- Start command: `cd server && npm start`
- Environment: `NODE_VERSION` (22.13+), `NODE_ENV=production`, `JWT_SECRET`, `BREVO_API_KEY`, `MAIL_FROM`

The free tier has an ephemeral filesystem and sleeps when idle, so data resets. For real persistence, use a paid instance with a persistent disk (set `DB_PATH` to a path on it) or move the data to a hosted database.

## Known limitations and next steps

- Free-tier hosting means data is not durable and scheduled emails only send while the server is awake.
- Capsules cannot yet be edited or cancelled before they open.
- No password reset or email verification.
- Next steps: hosted database, delete/cancel capsule, email verification, a stricter Content-Security-Policy (move inline handlers into scripts).

## Credits

Built by **YEROLU SHERLY LEONA**. Pixel-art assets and the ARCADECLASSIC font are used for this project; check each asset's license before reusing or redistributing them.