// Sends ONE test email and explains any problem in plain words.
// Run inside the server folder:   node test-email.js your@email.com
require("dotenv").config();
const nodemailer = require("nodemailer");

const to = process.argv[2];
const env = process.env;
let stop = false;
const problem = msg => { console.log("PROBLEM: " + msg); stop = true; };

if (!to) problem("Tell me where to send the test. Run:  node test-email.js your@email.com");
for (const k of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"])
  if (!env[k]) problem(`${k} is empty or missing. Check your .env file (it must be named exactly .env, inside the server folder).`);
if (/your-api-key|app-password/i.test(env.SMTP_PASS || ""))
  problem("SMTP_PASS still has the example text. Replace it with your real key or app password, then SAVE the file.");
else if (/\s/.test(env.SMTP_PASS || ""))
  problem("SMTP_PASS has a space in it. Remove all spaces and quotes.");
else if ((env.SMTP_HOST || "").includes("resend") && env.SMTP_PASS && !env.SMTP_PASS.startsWith("re_"))
  problem("For Resend, SMTP_PASS must be an API key that starts with re_");
if (/^change-me/i.test(env.JWT_SECRET || ""))
  console.log("NOTE: JWT_SECRET still has the example text. Emails don't need it, but fix it before going live.");
if (stop) process.exit(1);

function explain(m) {
  if (/535|Invalid login|authentication/i.test(m))
    return "The email service said NO to your username or key. The key is wrong, was copied with a missing letter, or SMTP_USER is wrong (for Resend it must be exactly: resend).";
  if (/testing emails|own email|verify a domain|403/i.test(m))
    return "Resend test mode only sends to the email address you signed up to Resend with. Send the test to that address, or use Gmail instead.";
  if (/ENOTFOUND|EAI_AGAIN/.test(m))
    return "Cannot find the email server. Check your internet and that SMTP_HOST is spelled right.";
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|timeout/i.test(m))
    return "The connection was blocked or too slow. Antivirus, a firewall or your network may block port 465. Try a phone hotspot, or set SMTP_PORT=587.";
  return null;
}

const port = Number(env.SMTP_PORT);
const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST, port, secure: port === 465,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
});

(async () => {
  try {
    console.log(`Connecting to ${env.SMTP_HOST} ...`);
    await transporter.verify();
    console.log("Login accepted. Sending a test email to " + to + " ...");
    await transporter.sendMail({
      from: env.MAIL_FROM, to,
      subject: "DEMAIN test email",
      text: "If you can read this, DEMAIN can send emails."
    });
    console.log("SUCCESS! Check the inbox (and the spam folder) of " + to);
  } catch (err) {
    console.log("\nFAILED: " + err.message);
    const why = explain(String(err.message));
    if (why) console.log("\nWHAT IT MEANS: " + why);
    process.exit(1);
  }
})();