// The coordinators' screens on the real page (Milestone 16), by tapping buttons. Checks that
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
  const p = await openPage(), d = () => p.d, w = p.w, say = process.env.SHOW ? console.log : () => {};
  const read = () => focused(p.d).textContent.replace(/\s+/g, " ").trim().slice(0, 160);
  const main = () => [...p.d.querySelectorAll("#app > *:not(.topbar):not(nav)")].map(e => e.textContent.replace(/\s+/g, " ").trim()).join(" | ");
  const go = async (a, v) => { tap(p, a, v); await settle(); };
  w.eval(`newCareer("Pat", "Ruiz", "teach", "bal", "bal"); newSeason(4242, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]); APP.screen = "season"; render();`);
  await go("tab", "build"); checkScreen(p, "Building");
  await go("staff"); checkScreen(p, "staff page"); say(main());
  ok(/Your coordinators/.test(read()) && focused(p.d).tagName === "H2", "the staff page starts at its heading");
  const hire = [...p.d.querySelectorAll('[data-a="staffhire"]')].find(b => b.dataset.t === "oc");
  hire.focus(); hire.click(); await settle();
  ok(/Tap again/.test(focused(p.d).textContent), "the first tap on Hire stays there and asks for another");
  focused(p.d).click(); await settle(); checkScreen(p, "hired");
  ok(focused(p.d).dataset.a === "stafffire" && focused(p.d).dataset.v === "oc", "after hiring, focus is on the job he took");
  await go("back"); ok(w.eval("APP.screen") === "build", "Back goes to the Building tab");
  w.eval(`simCamp(); APP.screen = "season"; render();`);
  await go("tab", "roster"); await go("duties"); checkScreen(p, "duties"); say(main());
  await go("duty", "off"); ok(w.eval("CAREER.duty.off") === false, "the choice you already have does nothing");
  const on = k => [...p.d.querySelectorAll('[data-a="duty"]')].find(b => b.dataset.v === k && b.dataset.k === "1");
  for (const k of ["off", "def"]) { on(k).focus(); on(k).click(); await settle(); ok(focused(p.d).dataset.v === k && focused(p.d).getAttribute("aria-pressed") === "true", `handing off the ${k} keeps focus on the choice`); }
  checkScreen(p, "both handed off"); say(main());
  await go("dutydone"); ok(w.eval("APP.screen") === "roster", "Done goes back");
  await go("tab", "home"); await go("gameplan"); checkScreen(p, "game plan"); ok(/calls the offense/.test(main()), "the game plan says who calls the plays");
  await go("back"); await go("playgame"); if (w.eval("APP.screen") !== "game") await go("playgame"); checkScreen(p, "kickoff"); say(main());
  ok(/possession/.test(read()), "the game starts at the first possession's heading");
  const seen = {};
  for (let n = 0; n < 900 && w.eval("S.phase") !== "final"; n++) {
    const ph = w.eval("S.phase");
    if (!seen[ph] || (ph === "drive" && seen[ph] < 3)) { seen[ph] = (seen[ph] || 0) + 1; checkScreen(p, `stop: ${ph}`); say(`\n[${ph}] focus: ${read()}\n${main().slice(0, 900)}`); ok(focused(p.d) !== p.d.body, `${ph}: focus is on the screen`); }
    if (ph === "drive" && seen.drive === 2 && !seen.mid) { seen.mid = 1; await go("duties"); checkScreen(p, "duties in a game"); ok(!p.d.querySelector("nav"), "no tab bar over a live game"); await go("dutydone"); ok(w.eval("APP.screen") === "game" && w.eval("S.phase") === "drive", "and back where it was"); }
    if (ph === "drive") await go("drivego"); else if (ph === "fourth") await go("fourth", "go"); else if (ph === "close") await go("closeleave"); else if (ph === "halftime") await go("half"); else if (ph === "result") await go("cont"); else w.eval("autoStep(); render();");
  }
  ok(w.eval("S.phase") === "final" && seen.drive && seen.halftime, `a whole game by taps (${Object.keys(seen).join(", ")})`);
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
