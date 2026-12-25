// Milestone 18 in the real page: what can be shared and what each post says, the Share screen in the
// iPhone app (stand-ins for Apple's plugins) and on the website, when the rating prompt is asked for,
// the Settings screen, and the list of other apps.
// Usage: node tests/share_dom.js   (needs jsdom: npm install)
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




const wait = ms => new Promise(r => setTimeout(r, ms));
function fakeApp() {
  const log = { shared: [], files: [], rates: 0, next: null };
  return { log, Capacitor: { isNativePlatform: () => true, Plugins: {
    InAppReview: { requestReview: async () => { log.rates++; } },
    Share: { share: async o => { log.shared.push(o); if (log.next) { const e = log.next; log.next = null; throw new Error(e); } return {}; } },
    Filesystem: { writeFile: async o => { log.files.push(o); return { uri: "file:///cache/" + o.path }; }, readFile: async () => { throw new Error("none"); }, rename: async () => ({}) }
  } } };
}
// A career with one of everything
const X = (o) => Object.assign({ seed: 1, year: 2026, school: "Cedar Valley Bobcats", sid: "a", w: 9, l: 3, t: 0, place: 1, finish: "Missed the playoffs", champ: false, cls: "1A", lvl: "hs", color: "#224488" }, o);
const SEASONS = [X({}), X({ seed: 2, year: 2027, w: 13, l: 1, champ: true, finish: "State champions" }), X({ seed: 3, year: 2028, w: 14, l: 0, champ: true, finish: "State champions" }),
  X({ seed: 4, year: 2029, school: "Northern Ridge Owls", sid: "b", cls: "D3", lvl: "col", w: 10, l: 0, finish: "No postseason" }), X({ seed: 5, year: 2030, school: "Northern Ridge Owls", sid: "b", cls: "D3", lvl: "col", w: 14, l: 1, champ: true, finish: "National champions" }),
  X({ seed: 6, year: 2031, school: "Harbor City Kings", sid: "c", cls: "PRO", lvl: "pro", role: "dc", w: 15, l: 5, t: 1, champ: true, finish: "Won the Sunday Bowl" }), X({ seed: 7, year: 2032, school: "Harbor City Queens", sid: "c", cls: "PRO", lvl: "pro", w: 8, l: 9 })];
(async () => {
  // ---- The app ----
  const app = fakeApp(), log = app.log, p = await openPage(null, { Capacitor: app.Capacitor }), g = c => p.w.eval(c);
  p.w.HTMLCanvasElement.prototype.getContext = () => null; // (jsdom can't draw; the card is checked by eye)
  p.w.eval(`newCareer("Dana", "Ruiz", BG_IDS_TEST(), "bal", "bal"); newSeason(77, null, 1, 1); CAREER.seasons = ${JSON.stringify(SEASONS)}; CAREER.coach.born = 1990;`.replace("BG_IDS_TEST()", "Object.keys(BACKGROUNDS)[0]"));
  g(`CAREER.hall = [Object.assign(hallEntry(CAREER, 2032), { last: "Marsh" })]`);
  const keys = JSON.parse(g(`JSON.stringify(CAREER.seasons.flatMap((x, i) => seasonMoments("now", CAREER.seasons, i).map(k => k[0])).concat("0|retire|0"))`));
  ok(keys.join() === "now|title|1,now|title|2,now|job|3,now|perfect|3,now|title|4,now|job|5,now|title|5,now|job|6,0|retire|0", "titles, moves, undefeated seasons and the retired career can be shared; a renamed team isn't a move: " + keys.join());
  const labels = g(`CAREER.seasons.flatMap((x, i) => seasonMoments("now", CAREER.seasons, i).map(k => k[1])).join("|")`).split("|");
  ok(new Set(labels).size === labels.length, "every Share button has a name of its own");
  keys.forEach(k => {
    const m = JSON.parse(g(`JSON.stringify(shareMoment("${k}"))`));
    ok(m.posts.length >= 4 && new Set(m.posts).size === m.posts.length, `${k}: several different posts`);
    m.posts.forEach(t => {
      const has = s => t.toLowerCase().includes(s.toLowerCase());
      ok([m.head, m.team, m.rec].every(has), `${k}: the post says what the card does (${m.head}, ${m.team}, ${m.rec}): ${t}`);
      ok(!/undefined|NaN|null|#|the the| a offensive|an defensive/i.test(t) && !/[^\x20-\x7e]/.test(t) && !/Ruiz|Marsh/.test(t), `${k}: clean, with no hashtag, emoji or coach's name: ${t}`);
    });
  });
  if (process.env.VERBOSE) keys.forEach(k => console.log(k + "\n  " + JSON.parse(g(`JSON.stringify(shareMoment("${k}").posts)`)).join("\n  ")));
  ok(/Sunday Bowl champions/.test(g(`shareMoment("now|title|5").head`)) && /Division III national/.test(g(`shareMoment("now|title|4").head`)), "each level's own title");
  ["now|title|0", "now|perfect|1", "now|job|1", "7|retire|0", "junk", ""].forEach(k => { ok(g(`shareMoment("${k}")`) === null, `nothing to share for "${k}"`); });

  ok(g(`shareMoment("now|title|1").posts.every(t => t.startsWith("Throwback to 2027: "))`), "a past season says when it was");
  g("SEASON.seed = 2"); ok(g(`shareMoment("now|title|1").posts.every(t => !/Throwback/.test(t))`), "the season just finished doesn't");

  // The coach's page and the Share screen
  g(`SEASON.myId = SEASON.districts[0].ids[0]; SEASON.phase = "regular"; APP.screen = "home"; render();`);
  tap(p, "coach"); await settle();
  ok(p.d.querySelectorAll('[data-a="share"]').length === 8, "the coach's page has a Share button by each moment");
  checkScreen(p, "coach");
  tap(p, "share", "now|title|1"); await settle();
  ok(/^Share: State champions$/.test(focused(p.d).textContent), "the Share screen opens on its heading");
  checkScreen(p, "share");
  const box = () => p.d.getElementById("sharetext"), first = box().value;
  ok(first.includes("https://apps.apple.com/app/id6835535305") && p.d.querySelector('label[for="sharetext"]'), "the post is in a labeled box, with the App Store link");
  tap(p, "sharesay"); await settle();
  ok(box().value !== first && focused(p.d).dataset.a === "sharesay", "different words, with focus kept on the button");
  g(`shareNow.png = "data:image/png;base64,QUJD"`);
  box().value = "My own words"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
  tap(p, "sharego"); await wait(20);
  ok(log.shared.length === 1 && log.shared[0].text === "My own words" && log.shared[0].files[0] === "file:///cache/friday-to-sunday.png" && log.files.some(f => f.data === "QUJD" && !f.encoding), "Share sends the edited text and the picture");
  ok(focused(p.d).id === "sharemsg" && /Thanks/.test(focused(p.d).textContent), "and says it's done");
  log.next = "Share canceled"; tap(p, "sharego"); await wait(20);
  ok(/Nothing was shared/.test(p.d.getElementById("sharemsg").textContent) && !btn(p.d, "sharego").disabled, "closing the sheet says so, and Share works again");
  checkScreen(p, "share after sharing");
  tap(p, "back"); await settle();
  ok(g("APP.screen") === "coach", "Back goes to the coach's page");
  // A new job, before and after the year turns over
  g(`SEASON.market = { took: SEASON.myId }; CAREER.job = Object.assign(newJob(), { id: SEASON.myId, role: "" });`);
  ok(g(`shareMoment("now|newjob|0").team === nameOf(SEASON.myId)`) && /newjob/.test(g("newJobShare()")), "a job just taken can be shared");
  g(`SEASON.market = null`); ok(g(`newJobShare()`) === "", "and only then");

  // Settings
  g(`APP.screen = "home"; render();`);
  tap(p, "settings"); await settle(); checkScreen(p, "settings");
  ok(btn(p.d, "setname", "0").getAttribute("aria-pressed") === "true", "the coach's name is off to start");
  tap(p, "setname", "1"); await settle();
  ok(btn(p.d, "setname", "1").getAttribute("aria-pressed") === "true" && /Signed, Coach Dana Ruiz\./.test(g(`sharePost(shareMoment("now|title|1"))`)) && /Coach Dana Ruiz/.test(g(`cardAlt(shareMoment("now|title|1"))`)), "turned on, it's in the post and on the card");
  const link = btn(p.d, "ratego");
  ok(link.href === "https://apps.apple.com/app/id6835535305?action=write-review" && link.target === "_blank", "Rate opens the App Store's review page");

  // The rating prompt: after the first season, then only after titles
  const ask = (i, more) => g(`SEASON.seed = ${i}; SEASON.review = ${more || "null"}; rateAfterSeason()`);
  ok(ask(1, "{ fired: true }") === false, "never as you're fired");
  ok(ask(1) === true, "after the first season");
  ok(ask(4) === false && ask(7) === false, "not after a season without a title");
  ok(ask(2) === true && ask(5) === true, "after every title");
  await wait(1700); ok(log.rates === 1, "asked through Apple's prompt, once for a burst");
  g(`localStorage.removeItem("friday-to-sunday-rate-first"); APP.rateFirst = 0`);
  ok(ask(2) === true && ask(4) === false, "a title in the first season asks once");
  tap(p, "setrate", "0"); await settle();
  ok(ask(2) === false, "turned off, never");
  g(`localStorage.removeItem("friday-to-sunday-rate")`); ok(ask(2) === false, "even if the device's storage is cleared: the save knows");
  tap(p, "setrate", "1"); await settle(); ok(ask(2) === true, "and it can be turned back on");
  link.addEventListener("click", e => e.preventDefault());
  p.d.addEventListener("click", e => { if (e.target.closest("a")) e.preventDefault(); });
  tap(p, "ratego"); ok(btn(p.d, "ratego").isConnected && ask(2) === false, "using the Rate button turns it off, without taking the link away mid-tap");
  await wait(700); ok(btn(p.d, "setrate", "0").getAttribute("aria-pressed") === "true", "and the setting shows it");

  // More apps
  tap(p, "back"); await settle(); tap(p, "moreapps"); await settle(); checkScreen(p, "more apps");
  ok([...p.d.querySelectorAll("#app h3")].map(h => h.textContent).join("|") === "Gridiron Duel: Play Caller|Salvo Command|Hidden Ranks|Shardkin: Eight Realms|Hull and Honor|What If I'd Invested", "six apps, in order");
  tap(p, "back"); await settle(); ok(g("APP.screen") === "home", "Back goes to the main menu");
  p.dom.window.close();

  // ---- The website ----
  let copied = "";
  const w = await openPage(null, { clipboard: { writeText: async t => { copied = t; } } });
  tap(w, "settings"); await settle(); checkScreen(w, "website settings"); w.w.HTMLCanvasElement.prototype.getContext = () => null;
  ok(!btn(w.d, "setrate") && w.w.eval("rateAfterSeason()") === false, "the website never asks for a rating");
  w.w.eval(`newCareer("Dana", "Ruiz", Object.keys(BACKGROUNDS)[0], "bal", "bal"); CAREER.seasons = ${JSON.stringify(SEASONS)}; act("share", { v: "now|title|1" })`); await settle();
  ok(!btn(w.d, "sharego") && !!btn(w.d, "sharepic"), "a browser with no share sheet has Copy the text and Download the picture");
  tap(w, "sharecopy"); await wait(20);
  ok(/apps\.apple\.com/.test(copied) && /copied/.test(w.d.getElementById("sharemsg").textContent), "Copy puts the post on the clipboard and says so");
  w.dom.window.close();
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL: " + (e.stack || e)); process.exit(1); });
