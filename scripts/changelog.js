// Builds js/changelog.js, the in-game What's new screen, from the "## Version X: What's New" sections of
// appstore/listing.md, so the game shows the same notes as the App Store, newest first.
// Usage: node scripts/changelog.js   (tests/changelog.js checks the two match)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
function changelogFrom(listing) {
  const out = [], re = /^## Version ([\d.]+): What's New[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/gm;
  let m;
  while ((m = re.exec(listing))) {
    const lines = m[2].split("\n").map(l => l.trim()).filter(Boolean);
    out.push({ v: m[1], intro: lines.filter(l => !l.startsWith("- ")).join(" "), items: lines.filter(l => l.startsWith("- ")).map(l => l.slice(2)) });
  }
  return out.sort((a, b) => b.v.split(".").map(Number).reduce((n, x, i) => n || x - (a.v.split(".").map(Number)[i] || 0), 0));
}
function changelogJs(listing) {
  return `// Friday to Sunday: What's new in each App Store update. Made by scripts/changelog.js from
// appstore/listing.md; change the notes there and run it again, not this file.
"use strict";
const CHANGELOG = ${JSON.stringify(changelogFrom(listing), null, 1)};
`;
}
if (require.main === module) {
  const js = changelogJs(fs.readFileSync(path.join(ROOT, "appstore", "listing.md"), "utf8"));
  fs.writeFileSync(path.join(ROOT, "js", "changelog.js"), js);
  console.log("Wrote js/changelog.js");
}
module.exports = { changelogFrom, changelogJs };
