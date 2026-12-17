# DEMAIN — a pixel-art time capsule

> **Seal it. Forget it. Relive it.**

DEMAIN is a pixel-art-inspired web app for sending messages into the future. Pick an emotion-based theme, write a message, choose an emoji, name a recipient and an opening date and time, then seal it. When the moment arrives, the recipient gets an email with a link to a flip-open postcard that reveals the message.

**Live demo:** <https://demain.onrender.com>

> **Heads-up:** the demo runs entirely on free tiers. The first visit after a quiet spell can take about a minute while the server wakes up, and an email can arrive a few minutes after the capsule's opening time.

<!-- Add 2–3 screenshots or a short GIF here, e.g. docs/screenshots/theme.png, postcard.png, reveal.png -->

## Features

- Account registration and login (bcrypt-hashed passwords, JWT sessions)
- Four visual themes: **Sky Letters**, **Midnight Echoes**, **Velvet Rain**, **Strawberry Memories**
- Lined-paper postcard editor with an emoji picker
- Schedule delivery for any future date and time (entered in local time, stored in UTC)
- Automatic email delivery when a capsule unlocks
- Flip-card reveal page for recipients; unlocked capsules can also be opened from "My Capsules"
- Responsive layouts, keyboard-accessible controls, and a retro DEMAIN.EXE-style popup

## Tech stack

| Layer | Tools |
|---|---|
| Front end | HTML, CSS (shared `base.css` + per-page styles), vanilla JavaScript |
| Back end | Node.js, Express 4 |
| Database | Postgres in production (free Neon database, via `pg`); SQLite (`node:sqlite`) for local development |
| Auth | `bcryptjs`, `jsonwebtoken` |
| Scheduling | `node-cron` every minute, plus a check on startup and on every `/health` request |
| Email | Brevo web API in production (free hosts block SMTP); SMTP through `nodemailer` locally |
| Hardening | `helmet`, `express-rate-limit`, input validation, HTML escaping |
| Hosting | Render (web service), Neon (database), Brevo (email), a free uptime pinger |

## How it works

1. A user registers and logs in. The browser keeps a signed token and sends it with each API call.
2. They pick a theme and write a message. The draft stays in the browser until they enter the recipient and opening time.
3. The server validates everything again (email format, future date, length limits) and stores the capsule.
4. A scheduler checks for capsules whose time has passed. For each one it **claims** the row first (so it can never be sent twice), emails the recipient, then marks it sent. Failed sends are retried.
5. The email contains a link to the reveal page. The recipient clicks it and flips the postcard to read the message.

### Design decisions

- **Messages stay hidden until unlock.** The capsule list never returns message text, and the reveal endpoints refuse to answer before the opening time.
- **Self-contained email links.** The link in the delivery email is signed with `JWT_SECRET` and carries the capsule itself, so it opens without a database lookup. It is only created at delivery time, after the capsule has unlocked.
- **Claim-before-send.** The change from `sealed` to `sending` is an atomic update, which prevents duplicate emails. A send interrupted by a restart is re-queued on startup.
- **Built for sleepy free hosting.** The server delivers anything that came due while it was asleep as soon as it starts, and a pinger hitting `/health` wakes it regularly and triggers a delivery check.
- **One database interface, two engines.** The same queries run on Postgres (production) and SQLite (development), so local setup needs no database server.
- **No native modules.** `node:sqlite` and the pure-JS `bcryptjs` avoid compiler toolchains on Windows and on hosts.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/register` | — | Create an account |
| POST | `/api/login` | — | Log in, returns a token |
| GET | `/api/capsules` | Bearer token | List your capsules (no message text) |
| POST | `/api/capsules` | Bearer token | Create a capsule |
| GET | `/api/capsule/:token` | — | Reveal a capsule from My Capsules (only after it unlocks) |
| GET | `/api/reveal?t=...` | — | Reveal from the signed link in the email |
| GET | `/health` | — | Health check; also triggers a delivery check |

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
    ├── test-email.js      sends one test email over SMTP and explains failures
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

Open <http://localhost:3000>. With no `DATABASE_URL`, the app stores data in a local SQLite file.

Useful helpers:

```bash
node server/check-assets.js                 # from the project root: verify images and fonts
node server/test-email.js you@example.com   # from /server: test SMTP settings
```

## Environment variables

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Long random string used to sign logins and email links (the server refuses to start without a real one) |
| `DATABASE_URL` | Postgres connection string (e.g. Neon). If empty, a local SQLite file is used |
| `BREVO_API_KEY` | Send email through Brevo's web API (needed on hosts that block SMTP) |
| `MAIL_FROM` | Sender, e.g. `DEMAIN <you@gmail.com>`; must be a verified sender in Brevo |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP settings, used when `BREVO_API_KEY` is not set |
| `BASE_URL` | Public address used in email links (defaults to Render's URL when deployed there) |
| `DB_PATH` | Optional path for the local SQLite file |
| `NODE_ENV` | `production` when deployed |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deployment (all free tiers)

1. **Neon:** create a project and copy its connection string into `DATABASE_URL`.
2. **Brevo:** verify a sender address and create an **API key** (not an SMTP key) whose **Transactional email** permission is set to **All**. Use that key as `BREVO_API_KEY`, and set `MAIL_FROM` to the verified address.
3. **Render:** create a Web Service from this repo.
   - Build command: `cd server && npm install`
   - Start command: `cd server && npm start`
   - Environment: `NODE_VERSION` (22.13+), `NODE_ENV=production`, `JWT_SECRET`, `DATABASE_URL`, `BREVO_API_KEY`, `MAIL_FROM`
4. **Pinger:** add a free job (cron-job.org, UptimeRobot) that requests `https://YOUR-APP.onrender.com/health` every ~10 minutes. It keeps the free server awake and triggers delivery of anything due.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Logs show `Brevo 403 ... not authorized for resource transactional.email` | The API key can't send. Edit it in Brevo and set Transactional email to **All**, or create a new key |
| Logs show a sender error from Brevo | `MAIL_FROM` is not exactly the address verified in Brevo |
| Logs show `(database: sqlite)` in production | `DATABASE_URL` is missing or misspelled on the host |
| Email link shows "Capsule not found" | The deployed `capsule.js` is out of date, or `JWT_SECRET` changed after the email was sent |
| First page load takes about a minute | The free server was asleep; the pinger reduces how often this happens |

## Known limitations and next steps

- On free hosting, delivery can be a few minutes late, because emails go out when the server is awake and the pinger checks about every 10 minutes.
- Capsules cannot yet be edited or cancelled before they open.
- No password reset or email verification.
- Mail sent from a personal address through Brevo may land in spam; a custom domain would improve deliverability.
- Next steps: delete/cancel capsule, email verification, a stricter Content-Security-Policy (move inline handlers into scripts).

## Credits

Built by [@sherly-leona](https://github.com/sherly-leona). Pixel-art assets and the ARCADECLASSIC font are used for this project; check each asset's license before reusing or redistributing them.