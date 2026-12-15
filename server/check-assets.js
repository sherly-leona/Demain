// Run from the project root:  node server/check-assets.js
// Lists every image/font your pages reference that is missing (or has the wrong capitalisation).
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const refs = new Map();   // "images/x.png" -> Set of files that use it

for (const d of ["html", "css", "javascript"]) {
  const dir = path.join(root, d);
  if (!fs.existsSync(dir)) { console.log(`! folder missing: ${d}/`); continue; }
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(html|css|js)$/.test(f)) continue;
    const text = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of text.matchAll(/(images|fonts)\/([\w.\-]+\.\w+)/g)) {
      const key = m[1] + "/" + m[2];
      if (!refs.has(key)) refs.set(key, new Set());
      refs.get(key).add(`${d}/${f}`);
    }
  }
}

let problems = 0;
for (const [key, users] of [...refs].sort()) {
  const [folder, name] = key.split("/");
  const dir = path.join(root, folder);
  const actual = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  if (actual.includes(name)) continue;
  problems++;
  const near = actual.find(a => a.toLowerCase() === name.toLowerCase());
  const used = [...users].join(", ");
  if (near) console.log(`CASE MISMATCH  ${key}  (your folder has "${near}")  used by: ${used}`);
  else console.log(`MISSING        ${key}  used by: ${used}`);
}
console.log(problems ? `\n${problems} problem(s) found.` : "All referenced images and fonts exist.");