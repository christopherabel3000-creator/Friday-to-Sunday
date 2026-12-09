// Milestone 10 in the real page: starting anywhere, the history screens, the names screen's template,
// rivalries and realignment, and next season's schedule, by tapping buttons the way a person would,
// with the same checks as tests/dom.js (focus on each new screen's heading, named buttons, unique ids).
// Usage: node tests/universe_dom.js   (needs jsdom: npm install)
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
  let copied = "";
  const clip = { writeText: t => { copied = t; return Promise.resolve(); } };
  const p = await openPage(null, { clipboard: clip });
  tap(p, "career");
  ok(btn(p.d, "cstart", "climb") && btn(p.d, "cstart", "climb").getAttribute("aria-pressed") === "true", "creating a coach: the full climb is picked to start");
  tap(p, "cstart", "any");
  ok(btn(p.d, "cstart", "any").getAttribute("aria-pressed") === "true", "anywhere can be picked");
  checkScreen(p, "new coach");
  type(p, "cfirst", "Kim"); type(p, "clast", "Lee");
  tap(p, "makecoach"); await settle();
  ok(p.w.eval("APP.screen") === "pickany" && focused(p.d) && /Pick your first job/.test(focused(p.d).textContent), "start anywhere: focus on the screen's heading");
  checkScreen(p, "pick anywhere");
  tap(p, "palv", "col"); tap(p, "pacl", "P4"); tap(p, "pacf", "k0");
  ok(focused(p.d) && focused(p.d).id === "pahead" && p.d.querySelectorAll('[data-a="takeany"]').length === 18, "a conference's programs, focus on its heading");
  checkScreen(p, "pick anywhere, a conference");
  tap(p, "takeany", "c0"); await settle();
  ok(p.w.eval("APP.screen") === "season" && p.w.eval("SEASON.myId") === "c0" && /Camp/.test(p.d.body.textContent), "the job: a power program's camp");
  // History: on the Career tab (Milestone 12)
  tap(p, "tab", "career"); tap(p, "history");
  ok(focused(p.d) && /^History$/.test(focused(p.d).textContent.trim()), "History: focus on its heading");
  checkScreen(p, "history");
  for (const t of ["awards", "programs", "rivals", "books", "champs"]) { tap(p, "hitab", t); checkScreen(p, `history, ${t}`); }
  tap(p, "hitab", "programs");
  ok(btn(p.d, "program", "c0"), "your program is listed");
  tap(p, "program", "c0");
  ok(p.w.eval("APP.screen") === "program" && focused(p.d) && focused(p.d).textContent === p.w.eval("schoolName(SEASON.schools.c0)") && /Rivalries/.test(p.d.body.textContent), "a program's page: focus on its name");
  checkScreen(p, "program");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "history", "Back goes to the history");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "coach", "and Back again to your coach, where it was opened");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "season", "then the season");
  // The names screen: the template, a list, rivalries and realignment
  tap(p, "gohome"); tap(p, "names"); tap(p, "nmtab", "share");
  tap(p, "nmtmpl", "col"); await settle(); await settle();
  ok(/^# Friday to Sunday names template/.test(copied) && copied.split("\n").filter(l => l.startsWith("school c")).length === 672, "copying the college template puts it on the clipboard");
  ok(focused(p.d) && focused(p.d).id === "nmmsg" && /template is copied/.test(focused(p.d).textContent) && p.d.getElementById("nmtmplout"), "and says so, with the template in a box too");
  checkScreen(p, "names, share");
  type(p, "nmin", "school c0: Lakeshore Tech / Herons / LTU / prestige 90 / color Navy\nrivalry c0 c1: The Big One\nsomething else");
  tap(p, "nmload");
  ok(focused(p.d) && focused(p.d).id === "nmmsg" && /Loaded 2 lines\. 1 line couldn't be read/.test(focused(p.d).textContent) && /Line 3/.test(p.d.body.textContent), "loading: what it read, and the line it couldn't");
  ok(p.w.eval("SEASON.schools.c0.town") === "Lakeshore Tech" && p.w.eval("SEASON.schools.c0.trad") === 90 && p.w.eval("SEASON.schools.c0.colorName") === "Navy", "your own program takes the name, prestige and color");
  checkScreen(p, "names, after a load");
  tap(p, "nmtab", "riv");
  ok(focused(p.d) && focused(p.d).id === "nmhead", "the Rivalries tab: focus on its heading");
  tap(p, "nmconf", "k0");
  ok(p.d.getElementById("nmr-c0|c1") && /The Big One/.test(p.d.getElementById("nmr-c0|c1").value), "the rivalry you started, with its name in a box");
  checkScreen(p, "names, rivalries");
  type(p, "nmpq", "lakeshore"); tap(p, "nmpgo");
  ok(focused(p.d) && focused(p.d).id === "nmphead" && btn(p.d, "nmpset", "c0"), "searching for the first school");
  tap(p, "nmtab", "swap");
  checkScreen(p, "names, realignment");
  tap(p, "nmtab", "col"); tap(p, "nmconf", "k0");
  ok(p.d.getElementById("nm-c0-p") && p.d.getElementById("nm-c0-k") && p.d.getElementById("nm-c0-k").tagName === "SELECT", "each school: a prestige box and a color list");
  checkScreen(p, "names, a conference");
  // Next season's schedule
  p.w.eval(`(() => { SEASON.phase = "regular"; SEASON.camp = 0; for (let guard = 0; guard < 40 && SEASON.phase !== "over"; guard++) { const gm = myGameIn(SEASON.week); if (gm && !played(gm)) simMyGame(); finishWeek(); } act("offseason"); const M = SEASON.market; M.done = true; M.stage = "done"; APP.screen = "offseason"; render(); })()`);
  await settle();
  ok(btn(p.d, "ncsched") && /Next season's schedule/.test(p.d.body.textContent), "the college offseason: next season's schedule");
  tap(p, "ncsched");
  ok(focused(p.d) && /Next season's non-conference games/.test(focused(p.d).textContent), "the schedule screen: focus on its heading");
  checkScreen(p, "next season's schedule");
  const w = p.w.eval("ncWeeks(ncNext(), SEASON.myId)[0]");
  tap(p, "ncweek", w);
  ok(focused(p.d) && focused(p.d).id === "ncpickhead", "choosing an opponent: focus on the week's heading");
  tap(p, "nclvl", "FCS");
  const cf = p.w.eval(`SEASON.confs.find(c => c.cls === "FCS").id`);
  tap(p, "ncconf", cf);
  ok(focused(p.d) && focused(p.d).id === "ncconfhead" && p.d.querySelectorAll('[data-a="ncset"]').length > 0, "a conference's programs, strongest first");
  checkScreen(p, "choosing an opponent");
  const opp = btn(p.d, "ncset").dataset.v;
  tap(p, "ncset", opp);
  ok(p.w.eval(`SEASON.nc.g[${w}][0]`) === opp && focused(p.d) && focused(p.d).dataset.a === "ncweek", "picked: focus back on the week");
  ok(new RegExp(`Week ${w}: home against`).test(p.d.body.textContent), "and the week says who");
  checkScreen(p, "after a pick");

  // A screen that can't draw from the save falls back to the season instead of stopping the game
  p.w.eval(`globalThis.__vs = SCREENS.standings; SCREENS.standings = () => { throw new Error("broken screen"); }; APP.screen = "standings"; save(); startNow(); SCREENS.standings = __vs;`);
  ok(p.w.eval("APP.screen") !== "standings" && p.d.getElementById("app").textContent.length > 100, `a screen that breaks on opening falls back to ${p.w.eval("APP.screen")}`);
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
