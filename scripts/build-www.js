// Friday to Sunday: puts the game's own files in www/, the folder the iPhone app is built from
// (capacitor.config.json). The game on GitHub Pages is served straight from the repo, so this is
// only for the app. Usage: node scripts/build-www.js
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "www");
const KEEP = ["index.html", "privacy.html", "support.html", "style.css", "js", "fonts"];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of KEEP) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
// A testing build (ios.yml): Settings can play as a new player (js/unlock.js)
if (process.env.FTS_TESTING === "1") {
  const f = path.join(OUT, "js", "unlock.js"), s = fs.readFileSync(f, "utf8"), on = s.replace("const UNLOCK_TESTING = false;", "const UNLOCK_TESTING = true;");
  if (on === s) throw new Error("js/unlock.js has no UNLOCK_TESTING to turn on");
  fs.writeFileSync(f, on);
  console.log("This is a testing build.");
}
console.log("www/ ready: " + KEEP.join(", "));
