// Milestone 11 in the real page: God mode's switch, its tools, its boxes on the roster, player and coach
// screens, this week's other games, and simming a win, by tapping and typing the way a person would,
// with the same checks as tests/dom.js (focus on each new screen's heading, named buttons, labeled
// boxes, unique ids).
// Usage: node tests/god_dom.js   (needs jsdom: npm install)
const path = require("path"), fs = require("fs");
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const ROOT = path.join(__dirname, "..");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const settle = (ms) => new Promise(r => setTimeout(r, ms || 0));

const HOST = "https://fts.test/";
class LocalOnly extends ResourceLoader {
  fetch(url) {
    if (!url.startsWith(HOST)) return null;
    const p = Promise.resolve(fs.readFileSync(path.join(ROOT, url.slice(HOST.length).split("?")[0])));
    p.abort = () => {};
    return p;
  }
}
async function openPage() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message || String(e)));
  vc.on("error", e => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
    runScripts: "dangerously", resources: new LocalOnly(), pretendToBeVisual: true, virtualConsole: vc, url: HOST + "index.html",
    beforeParse(window) { window.scrollTo = () => {}; }
  });
  await new Promise(r => dom.window.addEventListener("load", r));
  await settle();
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const btn = (d, a, v) => [...d.querySelectorAll(`[data-a="${a}"]`)].find(b => v == null || b.dataset.v === String(v) || b.dataset.t === String(v));
function tap(page, a, v) {
  const b = btn(page.d, a, v);
  if (!b) throw new Error(`no button ${a} ${v == null ? "" : v}`);
  b.focus();
  b.click();
  return b;
}
const focused = d => d.activeElement;
function checkScreen(page, label) {
  const d = page.d;
  ok(page.errors.length === 0, `${label}: no script errors (${page.errors.slice(0, 2).join(" | ")})`);
  [...d.querySelectorAll("button")].forEach(b => ok((b.textContent || "").trim().length > 0 || b.getAttribute("aria-label"), `${label}: every button has a name`));
  [...d.querySelectorAll("input:not([type=file]), select, textarea")].forEach(i => ok(i.id && d.querySelector(`label[for="${i.id}"]`), `${label}: every box has a label (${i.id})`));
  const ids = [...d.querySelectorAll("[id]")].map(e => e.id);
  ok(new Set(ids).size === ids.length, `${label}: no duplicate ids`);
}
function type(page, id, v) {
  const el = page.d.getElementById(id);
  if (!el) throw new Error(`no box ${id}`);
  el.focus(); el.value = v;
  el.dispatchEvent(new page.w.Event("input", { bubbles: true }));
}
// A God mode box: typed into, then left (the change event)
function setBox(page, id, v) {
  const el = page.d.getElementById(id);
  if (!el) throw new Error(`no box ${id}`);
  el.focus(); el.value = v;
  el.dispatchEvent(new page.w.Event("input", { bubbles: true }));
  el.dispatchEvent(new page.w.Event("change", { bubbles: true }));
  return el;
}
const said = async p => { await settle(120); return p.d.getElementById("sr").textContent; };

(async () => {
  const p = await openPage();
  tap(p, "career");
  type(p, "cfirst", "Kim"); type(p, "clast", "Lee");
  tap(p, "makecoach"); await settle();
  const job = p.d.querySelector('[data-a="takejob"]');
  ok(!!job, "the first job's pick");
  job.focus(); job.click(); await settle();
  ok(p.w.eval("APP.screen") === "season" && !p.w.eval("godOn()"), "a new career, God mode off");
  tap(p, "gohome");
  const sw = btn(p.d, "godmode");
  ok(sw && sw.getAttribute("aria-pressed") === "false" && !btn(p.d, "god"), "the main menu: the God mode switch, off");
  checkScreen(p, "main menu");
  tap(p, "godmode");
  ok(btn(p.d, "godmode").getAttribute("aria-pressed") === "true" && focused(p.d) === btn(p.d, "godmode") && /God mode on/.test(await said(p)), "turned on: the switch says so, keeps focus, and it's read out");
  ok(!!btn(p.d, "god"), "with the tools a tap away");
  checkScreen(p, "main menu, God mode on");
  // The tools: a district's schools, then one school's roster
  tap(p, "god");
  ok(p.w.eval("APP.screen") === "god" && focused(p.d) && /God mode tools/.test(focused(p.d).textContent), "the tools: focus on the heading");
  checkScreen(p, "God mode tools");
  tap(p, "godgrptop", "2A");
  ok(focused(p.d) && focused(p.d).id === "godghead" && /Class 2A, District 1/.test(focused(p.d).textContent), "another class: focus on its first district's heading");
  const team = p.d.querySelector('[data-a="godteam"]').dataset.v;
  tap(p, "godteam", team);
  ok(p.w.eval("APP.screen") === "roster" && p.d.getElementById("gt-trad") && p.d.getElementById("gt-off"), "a school's roster: its prestige and its coach's ratings");
  checkScreen(p, "roster, God mode");
  const box = setBox(p, "gt-trad", "88");
  ok(p.w.eval(`SEASON.schools["${team}"].trad`) === 88 && /Prestige 88/.test(await said(p)) && focused(p.d) === box, "prestige set by leaving its box: read out, with focus still there");
  setBox(p, "gt-off", "99");
  ok(p.w.eval(`SEASON.schools["${team}"].coach.off`) === 99, "the coach's offense");
  const def0 = p.w.eval(`SEASON.schools["${team}"].coach.def`);
  setBox(p, "gt-def", "120");
  ok(/from 1 to 99/.test(await said(p)) && p.w.eval(`SEASON.schools["${team}"].coach.def`) === def0 && p.d.getElementById("gt-def").value === String(def0), "a number past 99 says what it takes, and the box goes back to the number it had");
  const pid = p.d.querySelector('[data-a="player"]').dataset.v;
  tap(p, "player", pid);
  ok(p.w.eval("APP.screen") === "player" && p.d.getElementById("gp-spd") && p.d.getElementById("gp-pot"), "a player: a box for each rating and his potential");
  checkScreen(p, "player, God mode");
  setBox(p, "gp-spd", "96");
  ok(p.w.eval(`playerById(seasonSchool("${team}"), "${pid}").r.spd`) === 96 && /Speed 96\. .+ overall/.test(await said(p)), "speed set, and his new overall read out");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "roster" && p.d.getElementById("gt-trad").value === "88", "back on the roster, the prestige box shows what was set");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "god", "and Back again to the tools");
  // Your coach
  tap(p, "coach");
  ok(p.d.getElementById("gc-off") && btn(p.d, "godperk", "film"), "your coach: his ratings in boxes, and every perk");
  checkScreen(p, "your coach, God mode");
  const perk = tap(p, "godperk", "film");
  ok(btn(p.d, "godperk", "film").getAttribute("aria-pressed") === "true" && focused(p.d) === btn(p.d, "godperk", "film") && /learned/.test(await said(p)), "a perk given: pressed, focus kept, read out");
  void perk;
  setBox(p, "gc-mot", "91");
  ok(p.w.eval("CAREER.coach.mot") === 91, "Motivation set");
  // The season: camp done, then this week's other games and a win
  tap(p, "back");
  tap(p, "gohome"); tap(p, "season");
  tap(p, "campsim"); tap(p, "campsim"); await settle();
  if (p.w.eval("APP.screen") !== "season") tap(p, "gohome"), tap(p, "season");
  ok(p.w.eval("SEASON.phase") === "regular" && btn(p.d, "godsim", "win") && btn(p.d, "godres"), "week 1: God mode's panel on the week ahead");
  checkScreen(p, "week ahead, God mode");
  tap(p, "godres");
  ok(p.w.eval("APP.screen") === "godres" && focused(p.d) && /other games/.test(focused(p.d).textContent), "this week's other games: focus on the heading");
  checkScreen(p, "this week's other games");
  const choice = p.d.querySelector('[data-a="godf"][data-v="h"]'), gi = choice.dataset.t;
  ok(p.d.getElementById(choice.closest("[role=group]").getAttribute("aria-labelledby")), "each game's choices are a group named by the game");
  choice.focus(); choice.click();
  const again = p.d.querySelector(`[data-a="godf"][data-t="${gi}"][data-v="h"]`);
  ok(again.getAttribute("aria-pressed") === "true" && focused(p.d) === again && / win\./.test(await said(p)) && p.w.eval(`weekGames(1)[${gi}].force`) === "h", "a winner picked: pressed, focus kept, read out");
  tap(p, "back");
  ok(p.w.eval("APP.screen") === "season" && /1 set/.test(btn(p.d, "godres").textContent), "back on the week ahead, it says one game is set");
  tap(p, "godsim", "win"); await settle();
  ok(p.w.eval("APP.screen") === "week" && p.w.eval("winnerOf(myGameIn(1))") === p.w.eval("SEASON.myId") && p.w.eval(`weekGames(1)[${gi}].h`) === p.w.eval(`winnerOf(weekGames(1)[${gi}])`), "Sim a win: the week's results, a win, and the forced game as set");
  checkScreen(p, "week results after a forced win");
  // Off again: the boxes go
  tap(p, "gohome"); tap(p, "godmode");
  ok(btn(p.d, "godmode").getAttribute("aria-pressed") === "false" && !btn(p.d, "god") && /God mode off/.test(await said(p)), "turned off");
  tap(p, "season");
  ok(!btn(p.d, "godsim") && !/God mode/.test(p.d.getElementById("app").textContent), "the week ahead has no God mode panel");
  console.log(`${checks - fails}/${checks} checks passed`);
  if (fails) process.exit(1);
  process.exit(0);
})().catch(e => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
