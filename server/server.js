require("dotenv").config();
const path = require("path");
const express = require("express");
const { DatabaseSync } = require("node:sqlite");   // built into Node 22.5+, no compiling needed
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const cron = require("node-cron");
const crypto = require("crypto");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 16 || /^change-me/i.test(SECRET)) {
  console.error("JWT_SECRET is missing or still the example text. Set a long random value in .env");
  process.exit(1);
}

const db = new DatabaseSync(process.env.DB_PATH || path.join(__dirname, "demain.db"));
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS capsules(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  to_email TEXT NOT NULL,
  theme TEXT NOT NULL,
  emoji TEXT NOT NULL,
  message TEXT NOT NULL,
  open_at TEXT NOT NULL,            -- ISO string, UTC
  status TEXT NOT NULL DEFAULT 'sealed',  -- sealed | sending | sent
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);

// migration: public link token for the recipient's reveal page
if(!db.prepare("PRAGMA table_info(capsules)").all().some(c => c.name === "token"))
  db.exec("ALTER TABLE capsules ADD COLUMN token TEXT");
const newToken = () => crypto.randomBytes(16).toString("hex");
// BASE_URL: your own setting wins; on Render it falls back to the address Render gives the service
const BASE_URL = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");

const THEMES = {
  skyletters: "Sky Letters", midnightechoes: "Midnight Echoes",
  velvetrain: "Velvet Rain", strawberrymemories: "Strawberry Memories"
};
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const app = express();
app.set("trust proxy", 1);   // hosts put a proxy in front; needed for correct rate limiting
// CSP is off because the pages use inline onclick handlers; other security headers stay on
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));

const limiter = (limit, windowMs, error) => rateLimit({
  windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error }
});
app.use("/api", limiter(120, 60 * 1000, "Slow down a little and try again."));
app.use(["/api/login", "/api/register"],
  limiter(20, 15 * 60 * 1000, "Too many attempts. Please wait a few minutes and try again."));

// ---- serve ONLY the front-end folders (never the server folder / .env / db) ----
const root = path.join(__dirname, "..");
["html", "css", "javascript", "images", "fonts"].forEach(d =>
  app.use("/" + d, express.static(path.join(root, d))));
app.get("/", (req, res) => res.redirect("/html/index.html"));
app.get("/health", (req, res) => res.json({ ok: true }));

// ---- auth ----
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: "Please log in again." }); }
}

app.post("/api/register", (req, res) => {
  const username = String(req.body.username || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!username || username.length > 30) return res.status(400).json({ error: "Please enter a username (max 30 characters)." });
  if (!isEmail(email)) return res.status(400).json({ error: "Please enter a valid email!" });
  if (password.length < 6 || !/[@#*]/.test(password))
    return res.status(400).json({ error: "Password needs 6+ characters and one of @ # *" });
  if (db.prepare("SELECT 1 FROM users WHERE email=?").get(email))
    return res.status(409).json({ error: "This email is already registered. Try logging in!" });
  db.prepare("INSERT INTO users(username,email,password_hash) VALUES(?,?,?)")
    .run(username, email, bcrypt.hashSync(password, 10));
  res.json({ ok: true });
});

app.post("/api/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if (!user || !bcrypt.compareSync(String(req.body.password || ""), user.password_hash))
    return res.status(401).json({ error: "Wrong email or password! (This free demo resets whenever it sleeps, so if you registered a while ago, please register again.)" });
  const token = jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: "7d" });
  res.json({ token });
});

// ---- capsules ----
app.get("/api/capsules", auth, (req, res) => {
  // message is deliberately NOT returned: it stays a surprise until opened.
  // the reveal-page token is only handed out once the capsule has unlocked.
  const now = new Date();
  const rows = db.prepare(
    "SELECT id,title,to_email,theme,emoji,open_at,status,token FROM capsules WHERE user_id=? ORDER BY open_at"
  ).all(req.user.id);
  res.json(rows.map(r => {
    if (new Date(r.open_at) > now) { delete r.token; return r; }
    if (!r.token) {                       // capsule made before tokens existed
      r.token = newToken();
      db.prepare("UPDATE capsules SET token=? WHERE id=?").run(r.token, r.id);
    }
    return r;
  }));
});

app.post("/api/capsules", auth, (req, res) => {
  const b = req.body;
  const title = String(b.title || "").trim();
  const to = String(b.to || "").trim().toLowerCase();
  const message = String(b.message || "").trim();
  const openAt = new Date(b.openAt);
  if (!title || title.length > 40) return res.status(400).json({ error: "Title must be 1–40 characters." });
  if (!isEmail(to)) return res.status(400).json({ error: "Please enter a valid receiver email." });
  if (!message || message.length > 600) return res.status(400).json({ error: "Message must be 1–600 characters." });
  if (!THEMES[b.theme]) return res.status(400).json({ error: "Unknown theme." });
  if (!b.emoji || [...String(b.emoji)].length > 4) return res.status(400).json({ error: "Pick an emoji." });
  if (isNaN(openAt) || openAt <= new Date()) return res.status(400).json({ error: "The opening time must be in the future!" });
  db.prepare("INSERT INTO capsules(user_id,title,to_email,theme,emoji,message,open_at,token) VALUES(?,?,?,?,?,?,?,?)")
    .run(req.user.id, title, to, b.theme, b.emoji, message, openAt.toISOString(), newToken());
  res.json({ ok: true });
});

// public reveal page data: only available once the capsule's time has passed
app.get("/api/capsule/:token", (req, res) => {
  const c = db.prepare(`SELECT c.title,c.theme,c.emoji,c.message,c.open_at,u.username
    FROM capsules c JOIN users u ON u.id=c.user_id WHERE c.token=?`).get(req.params.token);
  if (!c) return res.status(404).json({ error: "Capsule not found." });
  if (new Date(c.open_at) > new Date())
    return res.status(403).json({ error: "This capsule is still sealed.", openAt: c.open_at });
  res.json({ title: c.title, theme: c.theme, emoji: c.emoji, message: c.message,
             openAt: c.open_at, from: c.username });
});

// ---- scheduler: deliver unlocked capsules ----
// ---- email: Brevo web API when BREVO_API_KEY is set (works on Render's free plan,
//      which blocks SMTP ports); otherwise normal SMTP (Gmail, Resend, ...) ----
const smtp = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  secure: Number(process.env.SMTP_PORT || 465) === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
}) : null;

function parseFrom(s) {   // 'DEMAIN <me@gmail.com>'  ->  { name, email }
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(s || "");
  return m ? { name: m[1].trim() || "DEMAIN", email: m[2].trim() } : { name: "DEMAIN", email: (s || "").trim() };
}

async function sendMail({ to, subject, html }) {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch(process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: parseFrom(process.env.MAIL_FROM), to: [{ email: to }], subject, htmlContent: html })
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
    return;
  }
  if (!smtp) throw new Error("No email service configured (set BREVO_API_KEY or SMTP_*).");
  await smtp.sendMail({ from: process.env.MAIL_FROM, to, subject, html });
}

async function deliver(c) {
  if (!c.token) {   // capsules made before the reveal page existed
    c.token = newToken();
    db.prepare("UPDATE capsules SET token=? WHERE id=?").run(c.token, c.id);
  }
  const sender = db.prepare("SELECT username FROM users WHERE id=?").get(c.user_id).username;
  const link = `${BASE_URL}/html/capsule.html?c=${c.token}`;
  await sendMail({
    to: c.to_email,
    subject: `${c.emoji} A time capsule from ${sender} just opened`,
    html: `<div style="font-family:monospace;background:#151414;color:#fff;padding:32px;max-width:560px">
      <h1 style="letter-spacing:4px">DEMAIN</h1>
      <p>${esc(sender)} sealed a time capsule for you, and today it opens.</p>
      <h2>${esc(c.emoji)} ${esc(c.title)}</h2>
      <p><a href="${link}" style="display:inline-block;padding:14px 28px;border:2px solid #d785f4;color:#fff;text-decoration:none">OPEN YOUR CAPSULE</a></p>
      <p style="opacity:.6">Seal it. Forget it. Relive it.</p></div>`
  });
}

let running = false;
cron.schedule("* * * * *", async () => {
  if (running) return;
  running = true;
  try {
    const due = db.prepare("SELECT * FROM capsules WHERE status='sealed' AND open_at<=?")
      .all(new Date().toISOString());
    for (const c of due) {
      // claim it first so it can never be sent twice
      const claimed = db.prepare("UPDATE capsules SET status='sending' WHERE id=? AND status='sealed'").run(c.id);
      if (!claimed.changes) continue;
      try {
        await deliver(c);
        db.prepare("UPDATE capsules SET status='sent' WHERE id=?").run(c.id);
        console.log(`Delivered capsule ${c.id} to ${c.to_email}`);
      } catch (err) {
        console.error(`Capsule ${c.id} failed, will retry:`, err.message);
        db.prepare("UPDATE capsules SET status='sealed' WHERE id=?").run(c.id);
      }
    }
  } finally { running = false; }
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV === "production" && BASE_URL.includes("localhost"))
  console.warn("WARNING: BASE_URL still points to localhost, so email links will not work for other people.");
app.listen(PORT, () => console.log(`DEMAIN running at http://localhost:${PORT}`));