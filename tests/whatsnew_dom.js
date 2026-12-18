// What's new after an update: shown once, to people who had the game, and then on to where they were. Checks that
// every screen draws, that focus lands where VoiceOver should start reading, that buttons and tables
// are labeled, and that a game survives a reload.
// Usage: node tests/dom.js   (needs jsdom: npm install)
const path = require("path"), fs = require("fs");
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const ROOT = path.join(__dirname, "..");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const settle = () => new Promise(r => setTimeout(r, 0));

// The page is served from a made-up address (so it gets real storage), backed by the repo's files.
// Nothing loads from the network (no fonts).
const HOST = "https://fts.test/";
class LocalOnly extends ResourceLoader {
  fetch(url) {
    if (!url.startsWith(HOST)) return null;
    const p = Promise.resolve(fs.readFileSync(path.join(ROOT, url.slice(HOST.length).split("?")[0])));
    p.abort = () => {};
    return p;
  }
}
// extra: things to add to the page's window before it loads (the browser's compression helpers,
// stand-ins for the clipboard and the online database)
async function openPage(storage, extra) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message || String(e)));
  vc.on("error", e => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
    runScripts: "dangerously", resources: new LocalOnly(), pretendToBeVisual: true, virtualConsole: vc, url: HOST + "index.html",
    beforeParse(window) {
      window.scrollTo = () => {};
      if (storage) for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, v);
      if (extra) for (const [k, v] of Object.entries(extra)) {
        if (k === "clipboard") Object.defineProperty(window.navigator, "clipboard", { value: v, configurable: true });
        else window[k] = v;
      }
    }
  });
  await new Promise(r => dom.window.addEventListener("load", r));
  await settle();
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const btn = (d, a, v) => [...d.querySelectorAll(`[data-a="${a}"]`)].find(b => v == null || b.dataset.v === String(v) || b.dataset.t === String(v));
function tap(page, a, v) {
  const b = btn(page.d, a, v);
  if (!b) throw new Error(`no button ${a} ${v == null ? "" : v}`);
  // A tap (or VoiceOver double-tap) puts focus on the button before it acts
  b.focus();
  b.click();
  return b;
}
// The element VoiceOver starts on after a tap
const focused = d => d.activeElement;
function checkScreen(page, label) {
  const d = page.d;
  ok(page.errors.length === 0, `${label}: no script errors (${page.errors.slice(0, 2).join(" | ")})`);
  [...d.querySelectorAll("button")].forEach(b => ok((b.textContent || "").trim().length > 0 || b.getAttribute("aria-label"), `${label}: every button has a name`));
  const ids = [...d.querySelectorAll("[id]")].map(e => e.id);
  ok(new Set(ids).size === ids.length, `${label}: no duplicate ids`);
  [...d.querySelectorAll("table")].forEach(t => ok(t.querySelectorAll("th").length > 0, `${label}: tables have headers`));
}

(async () => {
  const dump = p => { const o = {}; for (let i = 0; i < p.w.localStorage.length; i++) { const k = p.w.localStorage.key(i); o[k] = p.w.localStorage.getItem(k); } return o; };
  const KEY = "friday-to-sunday-seen", text = p => p.d.getElementById("app").textContent, scr = p => p.w.eval("APP.screen");
  // Somebody new
  const a = await openPage();
  const V = a.w.eval("CHANGELOG[0].v");
  ok(scr(a) === "home" && a.w.localStorage.getItem(KEY) === V, "somebody new starts at the main menu, with nothing to catch up on");
  a.w.eval(`newCareer("Pat", "Ruiz", "teach", "bal", "bal"); newSeason(4242, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]); simCamp(); APP.screen = "season"; save(); render();`);
  tap(a, "tab", "schedule"); await settle();
  const st = dump(a);
  const same = await openPage(st);
  ok(scr(same) === "schedule", "opening the same version again goes straight back");
  // A save from before this screen: the newest version's notes, then the schedule
  const old = Object.assign({}, st); delete old[KEY];
  for (const k in old) if (old[k].includes('"seenV"')) old[k] = old[k].replace(/"seenV":"[^"]*",?/g, "").replace(/,}/g, "}");
  const b = await openPage(old);
  checkScreen(b, "what's new");
  ok(scr(b) === "whatsnew" && focused(b.d).tagName === "H2" && focused(b.d).textContent === `What's new in version ${V}`, `an update opens on what's new, at its heading (${focused(b.d).textContent})`);
  ok(b.w.eval("CHANGELOG[0].items").every(t => text(b).includes(t)) && b.d.querySelectorAll("#app h3").length === 1 && !b.d.querySelector("nav"), "with all of this version's notes");
  // Closed without going on: it's still there next time
  const b2 = await openPage(dump(b));
  ok(scr(b2) === "whatsnew", "closed before going on, it shows again");
  tap(b2, "mute"); await settle(); ok(scr(b2) === "whatsnew", "the sound button doesn't count");
  tap(b2, "newsdone"); await settle(); checkScreen(b2, "after it");
  ok(scr(b2) === "schedule" && b2.w.localStorage.getItem(KEY) === V, "then on to the screen they were on");
  const b3 = await openPage(dump(b2)); ok(scr(b3) === "schedule", "and never again for this version");
  const cleared = dump(b2); delete cleared[KEY];
  const b4 = await openPage(cleared); ok(scr(b4) === "schedule", "the save remembers too");
  // Two versions behind: both, newest first
  const from = a.w.eval("CHANGELOG[2].v"), behind = Object.assign({}, old, { [KEY]: from });
  const c = await openPage(behind);
  ok([...c.d.querySelectorAll("#app h3")].map(h => h.textContent).join() === `Version ${V},Version ${c.w.eval("CHANGELOG[1].v")}`, "somebody two versions behind sees both");
  tap(c, "changelog"); await settle(); checkScreen(c, "earlier updates");
  ok(scr(c) === "changelog" && c.w.localStorage.getItem(KEY) === V, "Earlier updates opens the full list");
  tap(c, "back"); await settle(); ok(scr(c) === "schedule", "and Back goes on to where they were");
  // In the middle of a game
  const g = await openPage(st);
  g.w.eval(`act("playgame"); if (APP.screen !== "game") act("playgame");`); await settle();
  const mid = dump(g); delete mid[KEY]; for (const k in mid) mid[k] = mid[k].replace(/"seenV":"[^"]*",?/g, "").replace(/,}/g, "}");
  const h = await openPage(mid); ok(scr(h) === "whatsnew", "an update in the middle of a game");
  tap(h, "newsdone"); await settle(); checkScreen(h, "back in the game"); ok(scr(h) === "game" && h.w.eval("!!S && S.phase !== 'final'"), "goes back to the game");
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
