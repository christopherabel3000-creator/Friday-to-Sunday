// Milestone 9 in the real page: careers in five slots, worlds, a coach's age, and retirement, by
// tapping buttons the way a person would, with the same checks as tests/dom.js.
// Usage: node tests/legacy_dom.js   (needs jsdom: npm install)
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


function type(page, id, v) {
  const el = page.d.getElementById(id);
  if (!el) throw new Error(`no box ${id}`);
  el.focus(); el.value = v;
  el.dispatchEvent(new page.w.Event("input", { bubbles: true }));
}
const storageOf = w => { const out = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); out[k] = w.localStorage.getItem(k); } return out; };
async function newCoach(p, first, last, age, world) {
  type(p, "cfirst", first); type(p, "clast", last); type(p, "cage-new", String(age));
  if (world) tap(p, "lgworldpick", world);
  tap(p, "makecoach");
  await settle();
}

(async () => {
  const p = await openPage();
  tap(p, "career");
  ok(/Age/.test(p.d.body.textContent) && btn(p.d, "lgworldpick", "new") && btn(p.d, "lgworldpick", "new").getAttribute("aria-pressed") === "true", "a new coach: an age box, and a brand-new world picked");
  checkScreen(p, "new coach");
  await newCoach(p, "Pat", "Ruiz", 44, "new");
  ok(p.w.eval("APP.screen") === "pick", "on to the pick");
  tap(p, "takejob", p.w.eval("SEASON.districts[SEASON.district - 1].ids[0]"));
  tap(p, "gohome");
  ok(/Pat Ruiz, 44/.test(p.d.body.textContent) && btn(p.d, "careers") && /Careers and worlds/.test(btn(p.d, "careers").textContent) && !btn(p.d, "worlds") && btn(p.d, "coaches"), "the main menu: his age, one Careers and worlds button, and the coaches page");
  // Careers
  tap(p, "careers");
  ok(focused(p.d) && /Your careers and worlds/.test(focused(p.d).textContent), "Careers and worlds: focus on its heading");
  ok(btn(p.d, "lgwsel", p.w.eval("WORLDS[0].id")).getAttribute("aria-pressed") === "true" && /Career 1, playing now/.test(p.d.body.textContent) && btn(p.d, "lgnewin", "new"), "the world you're playing is picked, with career 1 in it, and a new world can be started");
  checkScreen(p, "careers");
  tap(p, "lgnewin", p.w.eval("WORLDS[0].id"));
  ok(p.w.eval("APP.screen") === "newcoach" && p.w.eval("APP.slot") === 2, "a new career in slot 2");
  const wid = p.w.eval("WORLDS[0].id");
  ok(btn(p.d, "lgworldpick", wid) && btn(p.d, "lgworldpick", wid).getAttribute("aria-pressed") === "true" && /World 1/.test(p.d.body.textContent), "it starts in World 1, the world it was started from");
  await newCoach(p, "Lee", "Moss", 52, wid);
  tap(p, "takejob", p.w.eval("SEASON.districts[SEASON.district - 1].ids[3]"));
  tap(p, "gohome"); tap(p, "careers");
  ok(/Coach Pat Ruiz, 44/.test(p.d.body.textContent) && /Career 2, playing now/.test(p.d.body.textContent), "career 1 is put away, career 2 is playing");
  tap(p, "lgplay", "1");
  await settle(); await settle();
  ok(p.w.eval("APP.slot") === 1 && p.w.eval("CAREER.coach.last") === "Ruiz" && p.w.eval("APP.screen") === "home", "Play career 1 switches back, to the main menu");
  // A reload keeps both careers
  const st = storageOf(p.w);
  p.dom.window.close();
  const q = await openPage(st);
  ok(q.w.eval("APP.slot") === 1 && q.w.eval("CAREER.coach.last") === "Ruiz" && q.w.eval("SLOTS[2] && SLOTS[2].coach") === "Coach Lee Moss" && q.w.eval("WORLDS.length") === 1, "after a reload: career 1 playing, career 2 put away, one world");
  tap(q, "careers"); tap(q, "lgplay", "2"); await settle(); await settle();
  ok(q.w.eval("CAREER.coach.last") === "Moss" && q.w.eval("coachAge(CAREER.coach)") === 52, "and career 2 comes back after the reload");
  // Worlds
  tap(q, "careers");
  ok(focused(q.d) && /Your careers and worlds/.test(focused(q.d).textContent) && /Careers 1 and 2/.test(q.d.body.textContent) && /2 careers/.test(btn(q.d, "lgwsel", wid).textContent), "the world says which careers use it");
  checkScreen(q, "worlds");
  type(q, `wn-${wid}`, "Home State");
  ok(q.w.eval("WORLDS[0].name") === "Home State", "a world can be renamed");
  // The coach's page: age and retirement
  tap(q, "gohome"); tap(q, "coach");
  ok(/Age 52/.test(q.d.body.textContent) && q.d.getElementById("cage-now"), "the coach's page shows his age, and a box to change it");
  type(q, "cage-now", "50");
  ok(q.w.eval("coachAge(CAREER.coach)") === 50, "changing his age");
  tap(q, "lgretire");
  ok(/Tap again/.test(btn(q.d, "lgretire").textContent), "retiring asks for a second tap");
  tap(q, "lgretire");
  ok(q.w.eval("CAREER.retire") === q.w.eval("SEASON.year") && btn(q.d, "lgunretire"), "then he's retiring after this season");
  checkScreen(q, "coach");
  tap(q, "coaches");
  ok(/Every coach in this world/.test(focused(q.d).textContent) && /Lee Moss/.test(q.d.body.textContent), "the coaches page");
  checkScreen(q, "coaches");
  // The year turns: he retires, and the next coach
  q.w.eval(`simSeason(); act("offseason"); autoMarket(); runNextYear()`);
  await new Promise(r => setTimeout(r, 200)); await settle();
  ok(q.w.eval("APP.screen") === "retired" && /Lee Moss retires/.test(q.d.body.textContent), "when the year turns, the retirement screen");
  checkScreen(q, "retired");
  tap(q, "lgnext");
  ok(/The next coach/.test(q.d.body.textContent) && !btn(q.d, "lgworldpick"), "the next coach: no world to pick");
  await newCoach(q, "Jo", "Moss", 27);
  ok(q.w.eval("APP.screen") === "pick" && q.w.eval("CAREER.hall.length") === 1, "on to a 1A pick");
  checkScreen(q, "next coach's pick");
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
