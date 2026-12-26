// Milestone 9 in the real page: careers in five slots, a coach's age, and retirement, by tapping buttons
// the way a person would, with the same checks as tests/dom.js. Milestone 19: uploading a names file at the
// top of the names screen, names from another save slot, and the names a new career starts with.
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
async function newCoach(p, first, last, age, names) {
  type(p, "cfirst", first); type(p, "clast", last); type(p, "cage-new", String(age));
  if (names) { tap(p, "lgnames", names); await settle(); await settle(); }
  tap(p, "makecoach");
  await settle();
}
// Choosing a file in a file box, as the phone's file picker does
async function upload(page, id, text) {
  const el = page.d.getElementById(id);
  if (!el) throw new Error(`no file box ${id}`);
  el.focus();
  Object.defineProperty(el, "files", { value: [{ name: "names.txt", text: () => Promise.resolve(text) }], configurable: true });
  el.dispatchEvent(new page.w.Event("change", { bubbles: true }));
  for (let i = 0; i < 6; i++) await settle();
}
const labelOf = (page, id) => { const l = page.d.querySelector(`label[for="${id}"]`); return l ? l.textContent.trim() : ""; };

(async () => {
  const p = await openPage();
  tap(p, "career");
  ok(/Age/.test(p.d.body.textContent) && btn(p.d, "lgnames", "own").getAttribute("aria-pressed") === "true" && !btn(p.d, "lgnames", "keep") && labelOf(p, "newnames") === "Upload a names file", "a new coach: an age box, the game's own names picked, and a box to upload a file");
  checkScreen(p, "new coach");
  await newCoach(p, "Pat", "Ruiz", 44);
  ok(p.w.eval("APP.screen") === "pick", "on to the pick");
  tap(p, "takejob", p.w.eval("SEASON.districts[SEASON.district - 1].ids[0]"));
  tap(p, "gohome");
  ok(/Pat Ruiz, 44/.test(p.d.body.textContent) && btn(p.d, "careers").textContent.trim() === "Careers" && btn(p.d, "coaches"), "the main menu: his age, the Careers button and the coaches page");
  // The names screen: uploading a file is the first thing under the heading
  tap(p, "names");
  const first = [...p.d.querySelectorAll("#app input, #app button, #app select, #app textarea")].filter(e => !e.closest(".topbar, header, .tabs, nav") && p.d.querySelector("#app h2").compareDocumentPosition(e) & 4)[0];
  ok(focused(p.d).textContent === "Rename schools and teams" && first && first.id === "namesfile" && first.type === "file" && labelOf(p, "namesfile") === "Upload a names file", `the names screen: the first control after its heading uploads a file (${first && (first.id || first.dataset.a)})`);
  ok(JSON.stringify([...p.d.querySelectorAll("#app h3")].map(h => h.textContent)) === JSON.stringify(["Upload a names file", "Names from another save slot", "Download", "Rename by hand", "Power conferences", "Paste or copy"]) && !btn(p.d, "nmtab", "share"), `then another slot's names, downloads, renaming by hand, and pasting; no Share tab (${[...p.d.querySelectorAll("#app h3")].map(h => h.textContent).join(", ")})`);
  ok(btn(p.d, "nmfile").disabled && btn(p.d, "nmreset").disabled && !btn(p.d, "nmtmplfile").disabled, "with no names yet there are none to download, but the template is there");
  checkScreen(p, "names");
  await upload(p, "namesfile", "# from a friend\nschool c0: Ohio State / Buckeyes / OSU / prestige 95 / color Scarlet\nconference k0: Big Ten\nschool d1s1: Milton / Eagles\nswap c3 c140\nschool c1 Michigan");
  ok(focused(p.d).id === "nmmsg" && /^Loaded 4 lines\. Changed: 1 college, 1 high school, 1 conference and 1 conference swap\. 1 line couldn't be read, listed below\./.test(focused(p.d).textContent), `a file loads, and the first thing read is what it changed (${focused(p.d).textContent})`);
  ok(/Line 6: it isn't in a form the game reads\. It reads: school c1 Michigan/.test(p.d.body.textContent) && p.w.eval("colWorld().schools.c0.town") === "Ohio State", "with the line it couldn't read");
  checkScreen(p, "names, after a file");
  await upload(p, "namesfile", "school c0: Ohio State / Buckeyes / OSU / prestige 95 / color Scarlet\nconference k0: Big Ten\nschool d1s1: Milton / Eagles\nswap c3 c140");
  ok(/^Loaded 4 lines\. Nothing changed: you already have these names\.$/.test(focused(p.d).textContent) && p.w.eval("NAMES.x.length") === 1, "the same file again changes nothing");
  await upload(p, "namesfile", "FTS1Z.abcdefghijklmnopqrstuvwxyz");
  ok(/That's a save, not a names file/.test(focused(p.d).textContent), "a save file says where it opens");
  ok(!btn(p.d, "nmfile").disabled && /The 4 names you've changed/.test(p.d.body.textContent), "and your names can be downloaded");
  tap(p, "nmtab", "find"); ok(focused(p.d).id === "nmsearch", "Search is still a tap away");
  checkScreen(p, "names, search");
  tap(p, "back");
  // Careers
  tap(p, "careers");
  ok(focused(p.d) && focused(p.d).textContent === "Your careers", "Careers: focus on its heading");
  ok(JSON.stringify([...p.d.querySelectorAll("#app h3")].map(h => h.textContent)) === JSON.stringify(["Career 1, playing now", "Career 2", "Career 3", "Career 4", "Career 5"]) && /4 names of its own/.test(p.d.body.textContent) && btn(p.d, "lgnew", "2").textContent === "Start career 2", "five slots, in order: the one you're playing, then the empty ones to start in");
  ok(!/world/i.test(p.d.getElementById("app").textContent), "and nothing about worlds");
  checkScreen(p, "careers");
  tap(p, "lgnew", "2");
  ok(p.w.eval("APP.screen") === "newcoach" && p.w.eval("APP.slot") === 2 && btn(p.d, "lgnames", "own").getAttribute("aria-pressed") === "true" && /Names from career 1/.test(btn(p.d, "lgnames", "s1").textContent), "a new career in slot 2, with the game's own names or career 1's");
  tap(p, "lgnames", "s1");
  ok(btn(p.d, "makecoach").disabled, "Find a job waits while career 1's names load");
  await settle(); await settle();
  ok(!btn(p.d, "makecoach").disabled && btn(p.d, "lgnames", "s1").getAttribute("aria-pressed") === "true" && btn(p.d, "lgnames", "own").getAttribute("aria-pressed") === "false", "career 1's names picked");
  await upload(p, "newnames", "school c0: Lakeshore Tech / Herons");
  ok(focused(p.d).id === "lgnmsg" && /1 name loaded for this career/.test(focused(p.d).textContent) && btn(p.d, "lgnames", "file").getAttribute("aria-pressed") === "true", "or a file's, which is read out");
  checkScreen(p, "new coach, with names to pick");
  await newCoach(p, "Lee", "Moss", 52, "s1");
  ok(p.w.eval("colWorld().schools.c0.town") === "Ohio State" && p.w.eval("colWorld().schools.c0.trad") === 95, "the career starts with the last pick: career 1's names, prestige and all");
  tap(p, "takejob", p.w.eval("SEASON.districts[SEASON.district - 1].ids[3]"));
  tap(p, "gohome"); tap(p, "names"); tap(p, "nmconf", "k0"); type(p, "nm-c1-t", "Ridge State");
  tap(p, "gohome"); tap(p, "careers");
  ok(/Coach Pat Ruiz, 44/.test(p.d.body.textContent) && /Career 2, playing now/.test(p.d.body.textContent), "career 1 is put away, career 2 is playing");
  tap(p, "lgplay", "1");
  await settle(); await settle();
  ok(p.w.eval("APP.slot") === 1 && p.w.eval("CAREER.coach.last") === "Ruiz" && p.w.eval("APP.screen") === "home" && !p.w.eval("NAMES.s.c1"), "Play career 1 switches back, to the main menu, and to its own names");
  // Names from another save slot
  tap(p, "names");
  const from2 = btn(p.d, "nmslot", "s2");
  ok(from2 && from2.textContent === "Career 2, Coach Lee Moss, 5 names", `career 2's names are a button (${from2 && from2.textContent})`);
  tap(p, "nmslot", "s2");
  ok(btn(p.d, "nmslot", "s2").textContent === "Tap again to load 5 names from career 2" && !p.w.eval("NAMES.s.c1"), "that asks for a second tap");
  tap(p, "nmslot", "s2"); for (let i = 0; i < 6; i++) await settle();
  ok(p.w.eval("NAMES.s.c1.t") === "Ridge State" && focused(p.d).id === "nmmsg" && /^Loaded the names from career 2\. Changed: 1 college\.$/.test(focused(p.d).textContent), `then loads them, and says what changed (${focused(p.d).textContent})`);
  checkScreen(p, "names, from another slot");
  // A reload keeps both careers
  tap(p, "gohome");
  const st = storageOf(p.w);
  p.dom.window.close();
  const q = await openPage(st);
  ok(q.w.eval("APP.slot") === 1 && q.w.eval("CAREER.coach.last") === "Ruiz" && q.w.eval("SLOTS[2] && SLOTS[2].coach") === "Coach Lee Moss" && q.w.eval("NAMES.s.c1.t") === "Ridge State" && q.w.eval("namesCount()") === 5, "after a reload: career 1 playing with its names, career 2 put away");
  tap(q, "careers"); tap(q, "lgplay", "2"); await settle(); await settle();
  ok(q.w.eval("CAREER.coach.last") === "Moss" && q.w.eval("coachAge(CAREER.coach)") === 52, "and career 2 comes back after the reload");
  // The coach's page: age and retirement
  tap(q, "coach");
  ok(/Age 52/.test(q.d.body.textContent) && q.d.getElementById("cage-now"), "the coach's page shows his age, and a box to change it");
  type(q, "cage-now", "50");
  ok(q.w.eval("coachAge(CAREER.coach)") === 50, "changing his age");
  tap(q, "lgretire");
  ok(/Tap again/.test(btn(q.d, "lgretire").textContent), "retiring asks for a second tap");
  tap(q, "lgretire");
  ok(q.w.eval("CAREER.retire") === q.w.eval("SEASON.year") && btn(q.d, "lgunretire"), "then he's retiring after this season");
  checkScreen(q, "coach");
  tap(q, "coaches");
  ok(/Every coach so far/.test(focused(q.d).textContent) && /Lee Moss/.test(q.d.body.textContent), "the coaches page");
  checkScreen(q, "coaches");
  // The year turns: he retires, and the next coach
  q.w.eval(`simSeason(); act("offseason"); autoMarket(); runNextYear()`);
  await new Promise(r => setTimeout(r, 200)); await settle();
  ok(q.w.eval("APP.screen") === "retired" && /Lee Moss retires/.test(q.d.body.textContent), "when the year turns, the retirement screen");
  checkScreen(q, "retired");
  tap(q, "lgnext");
  ok(/The next coach/.test(q.d.body.textContent) && !btn(q.d, "lgnames"), "the next coach: no names to pick");
  await newCoach(q, "Jo", "Moss", 27);
  ok(q.w.eval("APP.screen") === "pick" && q.w.eval("CAREER.hall.length") === 1, "on to a 1A pick");
  checkScreen(q, "next coach's pick");
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
