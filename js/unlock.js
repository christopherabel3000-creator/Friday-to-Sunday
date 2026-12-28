// Friday to Sunday: College and Pros, the one-time unlock (Milestone 20). In the iPhone app only: the
// website has everything open. High school is free. College and the pros come with the unlock, after one
// free college season for each player.
// Who has everything without buying it: anyone who first got the app before version 1.13 (Apple keeps that
// record, and a career already on the phone counts too), and any career started before the unlock came out,
// wherever it's loaded. Whenever the game can't tell, it stays open.
"use strict";

const UNLOCK_ID = "com.playbyear.fridaytosunday.collegepros";
// The first build with the unlock. Apple's record of a first download is its build number, so anything
// lower is someone who had the whole game.
const PAID_FROM_BUILD = 183;
// A career started on the website before this day keeps everything when it moves to the app
const UNLOCK_DAY = Date.UTC(2027, 0, 16);
// scripts/build-www.js turns this on for a testing build (its own version number, never sent to the App
// Store): Settings can then play as a new player
const UNLOCK_TESTING = false;

/* ---------- What this phone knows ---------- */
// who: "old" (had the app before the unlock: everything's open), "new", or null (not known yet: open);
// bought: the unlock is owned; trial: the free college season, once it's taken: { id: the career's,
// yr: the season's year }; test: set by hand in a testing build
const ACCESS_KEY = "friday-to-sunday-access";
let ACCESS = { v: 1, at: 0, who: null, bought: false, trial: null };
function storeAccess() { ACCESS.at = Date.now(); try { storeText(ACCESS_KEY, JSON.stringify({ v: 1, at: ACCESS.at, who: ACCESS.who, bought: ACCESS.bought, trial: ACCESS.trial, test: ACCESS.test })); } catch (e) { /* it's asked again next time */ } }

// Only in the iPhone app
const unlockOn = () => !!tipsPlugin();
// A career from before the unlock: no start on record (every career since version 1.13 has one), or
// started on the website in time
const careerOpen = () => !!CAREER && (!CAREER.from || (!CAREER.from.app && CAREER.from.at < UNLOCK_DAY));
const playerOpen = () => !unlockOn() || ACCESS.bought || ACCESS.who !== "new";
const allOpen = () => playerOpen() || careerOpen();
const careerId = () => (CAREER && CAREER.from && CAREER.from.at) || 0;
const trialLeft = () => !ACCESS.trial;
const clsLevel = cls => isPro(cls) ? "pro" : isCollege(cls) ? "col" : "hs";

// Where a career stands: "" (open), "soft" (the job market after the free season: a high school job is
// still open to you) or "hard" (nothing to do in it without the unlock)
function lockOf() {
  if (!SEASON || !CAREER || CAREER.wait || !SEASON.myId || allOpen()) return "";
  const off = SEASON.phase === "offseason", nx = CAREER.next, lv = nx ? nx.lvl : SEASON.lvl || "hs";
  // (a coach who's retiring can finish: the next one starts in high school)
  if (lv === "hs" || (off && retiring())) return "";
  const T = ACCESS.trial, yr = SEASON.year + (off ? 1 : 0);
  if (lv === "col" && (!T || (T.id === careerId() && T.yr === yr))) return "";
  return off && !marketClosed() ? "soft" : "hard";
}
// A new player in college, or on the way there, is using the free season
function claimTrial() {
  if (ACCESS.trial || !SEASON || !CAREER || CAREER.wait || !SEASON.myId || allOpen()) return;
  if ((CAREER.next ? CAREER.next.lvl : SEASON.lvl) !== "col") return;
  ACCESS.trial = { id: careerId(), yr: SEASON.year + (SEASON.phase === "offseason" ? 1 : 0) };
  storeAccess();
}

/* ---------- Asking Apple ---------- */
// At startup: what was kept (had: a career or a save was already on the phone before this version)
function accessStart(had) {
  let ls = null;
  try { ls = localStorage.getItem(ACCESS_KEY); } catch (e) { /* none */ }
  let d = null;
  try { d = JSON.parse(newerSave(ls, idbLoaded.access) || "null"); } catch (e) { d = null; }
  // (a choice made in a testing build ends with it: the real app decides afresh)
  if (d && d.test && !UNLOCK_TESTING) d = null;
  if (d && d.v === 1) ACCESS = Object.assign({ who: null, bought: false, trial: null }, d);
  else if (unlockOn()) { ACCESS.who = had ? "old" : null; storeAccess(); }
  checkAccess();
}
let accessBusy = null;
function checkAccess() {
  if (!unlockOn() || ACCESS.test || accessBusy) return accessBusy || Promise.resolve();
  const before = playerOpen();
  accessBusy = Promise.all([askFirstDownload(), askOwned()]).then(() => {
    accessBusy = null;
    if (playerOpen() !== before) { claimTrial(); render(); }
  });
  return accessBusy;
}
function askFirstDownload() {
  const P = tipsPlugin();
  if (ACCESS.who === "old") return Promise.resolve();
  return Promise.resolve().then(() => P.getAppTransaction()).then(r => {
    const t = r && r.appTransaction, n = t ? parseInt(t.originalAppVersion, 10) : NaN;
    if (!t) return;
    // Outside the App Store (TestFlight, Apple's reviewers) the number is always 1, so it says nothing
    const live = /production/i.test(t.environment || "");
    const who = live && !(n >= PAID_FROM_BUILD) ? "old" : "new";
    if (ACCESS.who !== who) { ACCESS.who = who; storeAccess(); }
  }).catch(e => {
    // Before iOS 16 Apple can't say, so everything is open for good
    if (/iOS 16/.test(String((e && e.message) || e))) { ACCESS.who = "old"; storeAccess(); }
  });
}
// Whether the unlock is owned now. A refund takes it back, but only when the phone is online to know.
function askOwned() {
  const P = tipsPlugin();
  return Promise.resolve().then(() => P.getPurchases({ productType: "inapp", onlyCurrentEntitlements: true })).then(r => {
    if (!r || !Array.isArray(r.purchases)) return;
    const own = r.purchases.some(p => p.productIdentifier === UNLOCK_ID && !p.revocationDate);
    if (own === ACCESS.bought || (!own && typeof navigator !== "undefined" && navigator.onLine === false)) return;
    ACCESS.bought = own; storeAccess();
  }).catch(() => { /* what's kept stands */ });
}
// Coming back to the app looks again: a purchase a parent approved, or one made on another device
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !playerOpen() && !unlockState.busy) checkAccess(); });

/* ---------- Buying and restoring ---------- */
// price: from the App Store, in the player's own currency (null: not asked yet; false: couldn't load)
const unlockState = { price: null, loading: false, busy: false, msg: "", done: false };
function loadUnlock() {
  const P = tipsPlugin();
  if (!P || unlockState.loading) return;
  unlockState.loading = true;
  Promise.resolve().then(() => P.getProducts({ productIdentifiers: [UNLOCK_ID], productType: "inapp" }))
    .then(r => { const p = ((r && r.products) || []).find(x => x.identifier === UNLOCK_ID); unlockState.price = p ? p.priceString || "" : false; })
    .catch(() => { unlockState.price = false; })
    .then(() => { unlockState.loading = false; if (currentView() === vUnlock) { render(); if (unlockState.price === false) announce("The price couldn't be loaded."); } });
}
function unlockSay(msg, done) {
  unlockState.busy = false; unlockState.msg = msg; unlockState.done = !!done;
  // (a career that was locked opens behind this screen, so stay on it to say so)
  if (done && APP.screen !== "unlock") { APP.unlockBack = APP.screen; APP.screen = "unlock"; }
  focusNext = { id: "unlockmsg" };
  save(); render();
}
function buyUnlock() {
  const P = tipsPlugin();
  if (!P || unlockState.busy) return;
  unlockState.busy = true; unlockState.msg = "";
  announce("Opening the App Store.");
  Promise.resolve().then(() => P.purchaseProduct({ productIdentifier: UNLOCK_ID, productType: "inapp", quantity: 1 })).then(() => {
    ACCESS.bought = true; storeAccess();
    unlockSay("Thank you! College and the pros are open, in every career.", true);
  }).catch(e => {
    const m = String((e && (e.message || e.errorMessage)) || e || "");
    unlockSay(/cancel/i.test(m) ? "Cancelled. You weren't charged." : /pending/i.test(m) ? "Your purchase is waiting for approval. College and the pros open once it's approved."
      : "The purchase didn't go through. Please try again later. If you were charged, use Restore purchase.");
  });
}
function restoreUnlock() {
  const P = tipsPlugin();
  if (!P || unlockState.busy) return;
  unlockState.busy = true; unlockState.msg = "";
  announce("Checking with the App Store.");
  Promise.resolve().then(() => P.restorePurchases()).then(() => Promise.all([askOwned(), ACCESS.test ? null : askFirstDownload()])).then(() => {
    if (playerOpen()) unlockSay("Restored. College and the pros are open, in every career.", true);
    else unlockSay("No purchase was found for this Apple account.");
  }, e => unlockSay(/cancel/i.test(String((e && e.message) || e)) ? "Cancelled." : "Couldn't reach the App Store. Check your internet connection and try again."));
}

/* ---------- The screens ---------- */
function vUnlock() {
  const U = unlockState, dis = U.busy ? " disabled" : "", lock = lockOf(), over = lock && ACCESS.trial && ACCESS.trial.id === careerId() && SEASON.lvl === "col";
  if (U.done || playerOpen()) return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday</p>
      <h2 data-focus tabindex="-1">College and Pros</h2>
    </div>
    <section class="panel"><p id="unlockmsg" tabindex="-1">${esc(U.msg || "You have the whole game.")}</p></section>
    <button class="btn" data-a="unlockno">Continue</button>`;
  if (U.price === null && !U.loading) loadUnlock();
  const why = over ? `Your free college season is over. ${lock === "soft" ? "Unlock to keep coaching in college, or take a high school job." : "Your career is saved right here."}`
    : lock ? "This career is in college or the pros. It's saved right here." : trialLeft() ? "Coaching in the pros is part of a one-time purchase. High school is free, and so is your first college season." : "You've used your free college season. High school is always free.";
  return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday</p>
      <h2 data-focus tabindex="-1">Unlock College and Pros</h2>
      <p class="muted">${esc(why)}</p>
    </div>
    ${U.msg ? `<section class="panel"><p id="unlockmsg" tabindex="-1">${esc(U.msg)}</p></section>` : ""}
    <section class="panel">
      <p>About 670 college programs and a 32-team pro league. Recruiting, NIL, the transfer portal, the draft, free agency and the salary cap.</p>
      <p>Pay once for every career you play. No subscription and no ads.</p>
      ${U.price === false ? `<p>The price couldn't be loaded. Check your internet connection and try again.</p><button class="btn" data-a="unlockretry">Try again</button>`
      : `<button class="btn" data-a="unlockbuy"${U.price === null ? " disabled" : dis}>${U.price === null ? "Loading the price" : `Unlock${U.price ? ` for ${esc(U.price)}` : ""}`}</button>`}
      <button class="btn ghost" data-a="unlockrestore"${dis}>Restore purchase</button>
      <button class="btn ghost" data-a="unlockno"${dis}>Not now</button>
    </section>`;
}
function showUnlock(back) {
  APP.unlockBack = back || APP.screen; APP.screen = "unlock";
  Object.assign(unlockState, { msg: "", done: false });
  scrollTop();
}
// Screens that still open while a career is locked: the ones that aren't part of it
const UNLOCK_FREE = new Set(["home", "exhibition", "newcoach", "saves", "tips", "careers", "changelog", "whatsnew", "coaches", "coachrec", "names", "share", "settings", "moreapps", "unlock", "history", "program", "rbook"]);
const viewLocked = () => lockOf() === "hard" && !UNLOCK_FREE.has(APP.screen) && !(APP.screen === "game" ? S && S.teams && !S.season : ["roster", "player", "depth"].includes(APP.screen) && APP.view && APP.view.ctx !== "season" && !(APP.view.ctx === "game" && S && S.season));

// The buttons that lead into college and the pros. True when the unlock screen came up instead.
function unlockStops(a, ds) {
  if (allOpen()) return false;
  claimTrial();
  const M = SEASON && SEASON.market;
  let lv = "";
  if (a === "takeany") { const hit = findNamed(ds.v); lv = hit ? clsLevel(hit[1].cls) : ""; }
  else if (a === "pursue" || a === "accept") { const id = a === "accept" ? M && M.offer : ds.v, s = id && jobSchool(id); lv = s ? clsLevel(s.cls) : ""; }
  if (lv === "pro" || (lv === "col" && !trialLeft())) { showUnlock(); return true; }
  const lock = lockOf();
  if ((a === "stay" || a === "counterstay") && lock === "soft") { showUnlock(); return true; }
  if (a === "nextyear" && lock) { showUnlock(); return true; }
  // The free season is over: the unlock comes up once, after the review
  if (a === "carousel" && lock === "soft" && CAREER.ulYear !== SEASON.year) { CAREER.ulYear = SEASON.year; M.stage = "news"; showUnlock("carousel"); return true; }
  return false;
}

// A small high school that would have a coach whose free season is over: the weakest 1A school
function smallHigh() {
  const H = hsWorld(), M = SEASON.market, str = s => s.rating.off + s.rating.def;
  return H ? Object.keys(H.schools).filter(id => H.schools[id].cls === "1A" && !M.tried[id]).sort((a, b) => str(H.schools[a]) - str(H.schools[b]) || (a < b ? -1 : 1))[0] : null;
}
// At the top of the job market
function unlockMarketNote() {
  if (allOpen()) return "";
  const M = SEASON.market;
  if (lockOf() === "soft") return `<section class="panel">
      <h3>High school jobs are open to you</h3>
      <p>Your free college season is over. Staying in college, or a pro job, comes with College and Pros.</p>
      <button class="btn ghost" data-a="unlock">Unlock College and Pros</button>
      ${M.offer && clsLevel(jobSchool(M.offer).cls) === "hs" ? "" : `<button class="btn ghost" data-a="unlockhs">Ask a small high school</button>`}
    </section>`;
  return !trialLeft() && marketJobs().some(id => clsLevel(jobSchool(id).cls) !== "hs") ? `<p class="panel">College jobs come with College and Pros.</p>` : "";
}
// On an offer from a college, for a player with the free season left
const unlockOfferNote = id => !allOpen() && trialLeft() && clsLevel(jobSchool(id).cls) === "col" ? "<p>Your first college season is free.</p>" : "";
// On Start anywhere, by level
const unlockPickNote = lv => allOpen() || lv === "hs" ? "" : `<p>${lv === "col" && trialLeft() ? "Your first college season is free. After that, college comes with College and Pros, a one-time purchase." : `Look around all you like. Coaching ${lv === "col" ? "in college" : "in the pros"} comes with College and Pros, a one-time purchase.`}</p>`;
// In Settings: what you have, and where to restore it
function unlockPanel() {
  if (!unlockOn()) return "";
  const has = ACCESS.bought ? "You've unlocked College and Pros. Thank you!" : ACCESS.who === "old" ? "You have the whole game, because you had it before College and Pros became a purchase." : playerOpen() ? "Everything is open." : `High school is free.${trialLeft() ? " So is your first college season." : ""}`;
  return `<section class="panel">
      <h3>College and Pros</h3>
      <p class="muted">${has}</p>
      ${playerOpen() ? "" : `<button class="btn ghost" data-a="unlock">Unlock or restore</button>`}
    </section>${UNLOCK_TESTING ? `<section class="panel">
      <h3>Testing</h3>
      <p class="muted">Only in this test build. Playing as a new player starts with the free college season unused and nothing bought. Careers from before the update stay open, so start a new one.</p>
      <div class="choices"><button class="btn ghost" data-a="unlocktest" data-v="new">Play as a new player</button><button class="btn ghost" data-a="unlocktest" data-v="old">Play as a current player</button></div>
    </section>` : ""}`;
}
function unlockAct(a, ds) {
  switch (a) {
    case "unlock": if (unlockOn()) showUnlock(); return true;
    case "unlockbuy": buyUnlock(); return true;
    case "unlockrestore": restoreUnlock(); return true;
    case "unlockretry": unlockState.price = null; loadUnlock(); return true;
    case "unlockno": {
      const b = APP.unlockBack;
      APP.screen = APP.screen === "unlock" ? (SCREENS[b] && b !== "unlock" ? b : "home") : "home";
      if (viewLocked()) APP.screen = "home";
      Object.assign(unlockState, { msg: "", done: false }); scrollTop(); return true;
    }
    case "unlockhs": {
      if (lockOf() !== "soft") return true;
      const M = SEASON.market, id = smallHigh();
      if (!id) return true;
      // (your college doesn't counter: staying isn't open to you)
      Object.assign(M, { offer: id, fallback: null, counter: null, countered: true, ctl: false, stage: "jobs" });
      APP.screen = "market"; focusNext = { id: "offer" }; return true;
    }
    case "unlocktest":
      if (!UNLOCK_TESTING) return true;
      Object.assign(ACCESS, { who: ds.v === "new" ? "new" : "old", bought: false, trial: null, test: true }); storeAccess();
      announce(ds.v === "new" ? "Playing as a new player." : "Playing as a current player."); return true;
  }
  return false;
}
