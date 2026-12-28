// College and Pros, the one-time unlock (Milestone 20), in the real page with a stand-in for Apple's
// purchase plugin: who has everything (the website, players from before, iOS 15, a failed check, a career
// from before), the one free college season for each player, what's locked after it, going back to high
// school, buying, cancelling, restoring, a refund, and playing offline.
// Usage: node tests/unlock_dom.js   (needs jsdom: npm install)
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




const ID = "com.playbyear.fridaytosunday.collegepros", KEY = "friday-to-sunday-access";
// first: Apple's record of the first download ({ v, env } or an error); owned: what the account has bought
function store(first, owned) {
  const st = { first, owned: owned || [], next: null, calls: [] };
  st.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: {
    getAppTransaction: async () => { if (st.first instanceof Error) throw st.first; return { appTransaction: { originalAppVersion: st.first.v, environment: st.first.env || "Production" } }; },
    getPurchases: async () => ({ purchases: st.owned.map(p => ({ productIdentifier: p })) }),
    getProducts: async o => ({ products: st.noPrice ? [] : o.productIdentifiers.map(id => ({ identifier: id, priceString: "$4.99" })) }),
    purchaseProduct: async o => { st.calls.push(o.productIdentifier); if (st.next) throw new Error(st.next); st.owned.push(o.productIdentifier); return {}; },
    restorePurchases: async () => { st.calls.push("restore"); }
  } } };
  return st;
}
const NEW = { v: "190" }, OLD = { v: "182" };
const wait = async () => { for (let i = 0; i < 8; i++) await settle(); };
const open = async (st, storage) => { const p = await openPage(Object.assign({ "friday-to-sunday-seen": "999" }, storage), st ? { Capacitor: st.Capacitor } : null); await wait(); p.get = x => p.w.eval(x); return p; };
const kept = p => { const o = {}; for (let i = 0; i < p.w.localStorage.length; i++) { const k = p.w.localStorage.key(i); o[k] = p.w.localStorage.getItem(k); } return o; };
const text = p => p.d.getElementById("app").textContent;
const screen = p => p.get("currentView().name");
// A new coach at Start anywhere, or in a job there
function newCoach(p) { p.get('CAREER = null; SEASON = null; OTHER = null; THIRD = null; APP.coachDraft = Object.assign(newDraft(), { first: "Al", last: "Reed", start: "any" }); APP.screen = "newcoach"; act("makecoach")'); }
const someTeam = (p, cls) => p.get(`[SEASON, OTHER, THIRD].map(W => Object.values(W.schools).find(s => s.cls === "${cls}")).find(Boolean).id`);
const take = (p, cls) => p.get(`act("takeany", { v: "${someTeam(p, cls)}" })`);
// The rest of the season, then the review
function playOut(p) {
  p.get('(() => { SEASON.phase === "preseason" && simCamp(); for (let i = 0; i < 40 && SEASON.phase !== "over"; i++) { const gm = myGameIn(SEASON.week); if (gm && !played(gm)) simMyGame(); finishWeek(); } })()');
  ok(p.get("SEASON.phase") === "over", "the season is played out");
}
(async () => {
  // Who has everything
  let p = await open(null);
  newCoach(p); take(p, "PRO");
  ok(p.get("SEASON.lvl") === "pro" && !p.d.querySelector('[data-a="unlock"]'), "the website: a pro job is open");
  const webOld = kept(p)["friday-to-sunday"] || p.get("JSON.stringify(currentSave())");
  p.get('act("settings")'); ok(!/College and Pros/.test(text(p)), "the website's settings don't mention it");

  p = await open(store(OLD)); newCoach(p); take(p, "PRO");
  ok(p.get("SEASON.lvl") === "pro" && p.get("ACCESS.who") === "old", "first downloaded before: everything's open");
  p = await open(store(new Error("App Transaction requires iOS 16.0 or later"))); newCoach(p); take(p, "PRO");
  ok(p.get("SEASON.lvl") === "pro" && p.get("ACCESS.who") === "old", "iOS 15: everything's open");
  p = await open(store(new Error("Failed to get app transaction: offline"))); newCoach(p); take(p, "PRO");
  ok(p.get("SEASON.lvl") === "pro" && p.get("ACCESS.who") === null, "a check that fails: open, and asked again next time");
  let st = store(NEW); p = await open(st, kept(p)); ok(p.get("ACCESS.who") === "new", "asked again next time");
  // A save already on the phone, with no record of access
  const had = await open(null); newCoach(had); take(had, "1A"); const hs = kept(had);
  p = await open(store({ v: "1", env: "Sandbox" }), hs);
  ok(p.get("ACCESS.who") === "old", "a career already on the phone counts, even when Apple can't say");
  p = await open(store({ v: "1", env: "Sandbox" })); ok(p.get("ACCESS.who") === "new", "TestFlight and Apple's reviewers, fresh: a new player");

  // Playing as a new player in a testing build doesn't last into the real app
  p = await open(store(OLD), Object.assign({}, hs, { [KEY]: JSON.stringify({ v: 1, at: 9e12, who: "new", bought: false, trial: null, test: true }) }));
  ok(p.get("ACCESS.who") === "old" && !p.get("ACCESS.test"), "a testing build's choice is dropped by the real app");

  // A new player
  st = store(NEW); p = await open(st);
  ok(!/College and Pros/.test(text(p)), "nothing about it on a new player's main menu");
  newCoach(p);
  ok(/first college season is free/.test(text(p)), "Start anywhere says the first college season is free");
  p.get('act("palv", { v: "pro" })'); ok(/Look around all you like/.test(text(p)), "the pros can be looked at");
  take(p, "PRO"); await wait();
  ok(screen(p) === "vUnlock" && p.get("SEASON.phase") === "pick", "a pro job opens the unlock screen instead");
  ok(btn(p.d, "unlockbuy").textContent === "Unlock for $4.99" && !btn(p.d, "unlockbuy").disabled, "with the price");
  ok(/Unlock College and Pros/.test(focused(p.d).textContent), "focus on its heading");
  checkScreen(p, "unlock");
  tap(p, "unlockno"); ok(screen(p) === "vPickAny", "Not now goes back");
  take(p, "P4");
  ok(p.get("SEASON.lvl") === "col" && p.get("lockOf()") === "" && p.get("!!ACCESS.trial"), "a college job starts, and takes the free season");
  playOut(p);
  p.get('act("season")'); ok(screen(p) !== "vUnlock", "the free season includes its summary");
  p.get('act("offseason")'); ok(screen(p) === "vReview", "and the review");
  const atReview = kept(p);
  tap(p, "carousel"); await wait();
  ok(screen(p) === "vUnlock" && /free college season is over/.test(text(p)), "then the unlock comes up");
  tap(p, "unlockno"); ok(screen(p) === "vCarousel", "Not now goes on to the coaching changes");
  p.get('act("market")'); ok(screen(p) === "vMarket" && /High school jobs are open to you/.test(text(p)), "the market says what's open");
  checkScreen(p, "market after the free season");
  if (btn(p.d, "stay")) { tap(p, "stay"); ok(screen(p) === "vUnlock", "staying needs the unlock"); tap(p, "unlockno"); }
  const col = p.get('marketJobs().find(id => !otherWorldJob(id)) || ""');
  if (col) { p.get(`act("pursue", { v: "${col}" })`); ok(screen(p) === "vUnlock" && !p.get("SEASON.market.offer"), "so does another college"); tap(p, "unlockno"); }
  tap(p, "unlockhs"); ok(focused(p.d).id === "offer" && /Class 1A/.test(text(p)), "a small high school makes an offer");
  tap(p, "accept"); ok(p.get("CAREER.next && CAREER.next.lvl") === "hs" && p.get("lockOf()") === "", "taking it unlocks the way on: " + screen(p));
  p.get("nextSeason(); afterYearTurn(); render()");
  ok(!p.get("SEASON.lvl") && p.get("SEASON.myId") && p.get("lockOf()") === "" && screen(p) !== "vUnlock", "back in high school, free");
  p.get('CAREER.rep = 99; SEASON.phase = "over"');
  // Another career: the free season is spent, once for each player
  newCoach(p); p.get('act("palv", { v: "col" })'); ok(/Look around all you like/.test(text(p)), "a second career: college can only be looked at");
  take(p, "D3"); ok(screen(p) === "vUnlock" && /used your free college season/.test(text(p)), "no second free season");
  tap(p, "unlockno"); take(p, "6A"); ok(!p.get("SEASON.lvl") && p.get("SEASON.myId"), "any high school is free");

  // Not buying: the career waits. Then buying it.
  st = store(NEW); st.next = "User cancelled"; p = await open(st, atReview);
  ok(p.get("ACCESS.trial.yr") === p.get("SEASON.year"), "the free season is remembered");
  tap(p, "carousel"); await wait(); tap(p, "unlockbuy"); await wait();
  ok(/weren't charged/.test(p.d.getElementById("unlockmsg").textContent) && focused(p.d).id === "unlockmsg" && !btn(p.d, "unlockbuy").disabled, "a cancel says so");
  st.next = "Transaction pending"; tap(p, "unlockbuy"); await wait(); ok(/waiting for approval/.test(text(p)), "a purchase waiting for a parent says so");
  st.next = "Network error"; tap(p, "unlockbuy"); await wait(); ok(/didn't go through/.test(text(p)), "a failure says so");
  st.next = null; tap(p, "unlockbuy"); await wait();
  ok(/Thank you! College and the pros are open/.test(text(p)) && focused(p.d).id === "unlockmsg" && st.calls.every(c => c === ID), "bought");
  checkScreen(p, "bought");
  tap(p, "unlockno"); ok(screen(p) === "vCarousel", "and on with the offseason");
  p.get('act("market")'); if (btn(p.d, "stay")) { tap(p, "stay"); ok(p.get("SEASON.market.done"), "staying works now"); }
  const bought = kept(p);
  // Offline, with nothing from Apple: still owned
  st = store(new Error("offline"), []); st.Capacitor.Plugins.NativePurchases.getPurchases = async () => { throw new Error("offline"); };
  p = await open(st, bought); ok(p.get("ACCESS.bought") && p.get("allOpen()"), "bought stays bought offline");
  // A refund: the career is locked but safe, and other screens still open
  st = store(NEW, []); p = await open(st, bought); ok(!p.get("ACCESS.bought"), "a refund takes it back");
  p.get('act("season")'); 
  if (p.get("lockOf()") === "hard") { ok(screen(p) === "vUnlock" && !p.d.querySelector(".tabbar"), "the career waits behind the unlock screen"); checkScreen(p, "locked career"); tap(p, "unlockno"); ok(screen(p) === "vHome", "Not now goes to the main menu"); }
  else ok(false, "a refunded career that stayed in college is locked: " + p.get("lockOf()"));
  p.get('act("saves")'); ok(screen(p) === "vSaves", "saves still open"); p.get('act("careers")'); ok(screen(p) === "vCareers", "so do the careers");
  // Restoring
  p.get('act("gohome"); act("settings")'); tap(p, "unlock"); await wait(); tap(p, "unlockrestore"); await wait(); ok(/No purchase was found/.test(text(p)), "nothing to restore says so");
  st.owned.push(ID); tap(p, "unlockrestore"); await wait(); ok(/Restored/.test(text(p)) && p.get("ACCESS.bought"), "restored");
  // The price can't load
  st = store(NEW); st.noPrice = true; p = await open(st); p.get('act("settings")'); tap(p, "unlock"); await wait();
  ok(/price couldn't be loaded/.test(text(p)) && !btn(p.d, "unlockbuy") && !!btn(p.d, "unlockrestore"), "no price: try again, and restore still there");
  st.noPrice = false; tap(p, "unlockretry"); await wait(); ok(!!btn(p.d, "unlockbuy"), "try again works");

  // Careers moved in from the website
  p = await open(store(NEW)); p.w.__web = webOld;
  p.get("(() => { const d = JSON.parse(__web); delete d.career.from; adoptSave(checkSave(d).save); })()"); p.get('act("season")');
  ok(p.get("SEASON.lvl") === "pro" && screen(p) !== "vUnlock", "a career from before the unlock is open wherever it's loaded");
  newCoach(p); take(p, "PRO"); ok(screen(p) === "vUnlock", "but only that career");
  p.get("(() => { const d = JSON.parse(__web); d.career.from = { at: UNLOCK_DAY + 1, app: 0 }; adoptSave(checkSave(d).save); })()"); p.get('act("season")');
  ok(screen(p) === "vUnlock", "a website career started after the unlock isn't");
  p.get("(() => { const d = JSON.parse(__web); d.career.from = { at: UNLOCK_DAY - 1, app: 1 }; adoptSave(checkSave(d).save); })()"); p.get('act("season")');
  ok(screen(p) === "vUnlock", "nor is another player's paid career");
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL: " + (e.stack || e)); process.exit(1); });
