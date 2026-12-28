// Friday to Sunday: your five careers, the names each one keeps, and a coach's whole life (Milestone 9,
// and Milestone 19, which took saved worlds out). Up to five careers are kept at once, each in its own
// save slot with its own teams and names. A coach has an age, can retire, and goes on the coaches page
// before the next coach starts at the bottom, with every team where it stands.
"use strict";

const WORLDS_KEY = "friday-to-sunday-worlds", SLOTS_KEY = "friday-to-sunday-slots", SLOT_COUNT = 5;
const slotKey = n => `friday-to-sunday-slot-${n}`;
const AGE_MIN = 22, AGE_MAX = 75, AGE_START = 30, AGE_LEGACY = 35;

/* ---------- The names a career keeps ---------- */
// Every career's names are in its own save. Until version 1.12 they belonged to a saved world that careers
// could share, kept under WORLDS_KEY: OLD_WORLDS is that list, [{ id, name, names, lay, at, spare }]. A career
// from then says which one it was in (CAREER.world) until the first time it's opened, when it takes the
// names with it (settleNames). A world no career was in is a spare: its names stay on the list of names to
// load, so nothing anybody typed is lost.
let OLD_WORLDS = [];
const oldWorld = id => (id ? OLD_WORLDS.find(w => w.id === id) || null : null);
function readOldWorlds() {
  let ls = null;
  try { ls = localStorage.getItem(WORLDS_KEY); } catch (e) { /* none */ }
  try {
    const d = JSON.parse(newerSave(ls, idbLoaded.worlds) || "null");
    OLD_WORLDS = d && Array.isArray(d.list) ? d.list.filter(w => w && w.id).map(w => ({ id: String(w.id), name: cleanNameText(w.name) || "An older career", names: normNames(w.names), at: w.at || 0, lay: w.lay === 2 ? 2 : 1, spare: w.spare === 1 || w.spare === 0 ? w.spare : null })) : [];
  } catch (e) { OLD_WORLDS = []; }
}
function storeOldWorlds() { try { storeText(WORLDS_KEY, JSON.stringify({ at: Date.now(), list: OLD_WORLDS })); } catch (e) { /* best-effort */ } }
// Once, on the first start after the update: which of them no career is in
function sortOldWorlds() {
  if (!OLD_WORLDS.some(w => w.spare == null)) return;
  const used = new Set([CAREER && CAREER.world]);
  for (const n in SLOTS) if (SLOTS[n]) used.add(SLOTS[n].world);
  OLD_WORLDS.forEach(w => { if (w.spare == null) w.spare = !used.has(w.id) && namesCountOf(w.names) ? 1 : 0; });
  storeOldWorlds();
}
// Two names lists in one: the first one's names win, and the second fills in what it doesn't have
// (rivalry names go together the same way; swaps come from the first list, or the second if it has none)
function mergeNames(a, b) {
  const out = normNames(a), x = normNames(b);
  for (const id in x.s) { const own = out.s[id] || {}; for (const k in x.s[id]) if (own[k] == null) own[k] = x.s[id][k]; out.s[id] = own; }
  ["c", "b", "l", "r"].forEach(k => { for (const id in x[k]) if (!out[k][id]) out[k][id] = x[k][id]; });
  if (!out.x.length && x.x.length) out.x = x.x;
  if (!out.lay && x.lay) out.lay = x.lay;
  return out;
}
const namesCountOf = n => ["s", "c", "b", "l", "r"].reduce((t, k) => t + Object.keys((n && n[k]) || {}).length, 0) + ((n && n.x) || []).length;
// The names in play, with the college setup their ids are for (cworld.js COL_LAYOUTS). Every save takes them
// from here, so they're marked before a career is ever put away or replaced.
function namesNow() {
  const C = colWorld();
  if (C) NAMES.lay = C.lay || 1; else if (!NAMES.lay) NAMES.lay = NEW_LAYOUT;
  return NAMES;
}
// After a save is put in place (at startup, from a slot, or from a save code): the names in play are that
// save's, and the ones from the world it was in, if it's from before 1.12. device: the names kept on the
// device count too (a save from before there were slots).
function settleNames(saveNames, device) {
  const old = CAREER ? oldWorld(CAREER.world) : null;
  NAMES = old ? mergeNames(old.names, saveNames) : device ? mergeNames(NAMES, saveNames) : normNames(saveNames);
  if (CAREER) delete CAREER.world;
  namesNow();
  storeNames();
}
// The names in a career put away in a slot, or null
function slotNames(n) {
  return readSlot(n).then(text => {
    let d = null;
    try { d = JSON.parse(text || "null"); } catch (e) { d = null; }
    if (!d) return null;
    const C = [d.season, d.other, d.third].find(w => w && w.lvl === "col"), old = d.career ? oldWorld(d.career.world) : null;
    const x = old ? mergeNames(old.names, d.names) : normNames(d.names);
    x.lay = C ? C.lay || 1 : x.lay || (old ? old.lay : NEW_LAYOUT);
    return x;
  }, () => null);
}
// How many names a career has: counted when it was put away, or its old world's
function slotNameCount(n) {
  const x = SLOTS[n];
  if (!x || x.empty) return 0;
  if (x.names != null) return x.names;
  const old = oldWorld(x.world);
  return old ? namesCountOf(old.names) : 0;
}
// Everywhere names can be loaded from besides a file: your other careers, then the spares.
// [{ v: "s2" or "w" and an id, nm: "career 2", who, n }]
function nameSources() {
  const out = [];
  for (let n = 1; n <= SLOT_COUNT; n++) if (n !== (APP.slot || 1) && slotNameCount(n)) out.push({ v: `s${n}`, nm: `career ${n}`, who: SLOTS[n].coach || "a new coach", n: slotNameCount(n) });
  OLD_WORLDS.forEach(w => { if (w.spare === 1) out.push({ v: `w${w.id}`, nm: w.name, who: "", n: namesCountOf(w.names) }); });
  return out;
}
const sourceNames = v => (v[0] === "w" ? Promise.resolve(oldWorld(v.slice(1)) ? Object.assign(normNames(oldWorld(v.slice(1)).names), { lay: oldWorld(v.slice(1)).lay }) : null) : slotNames(+v.slice(1)));
function deleteSpare(id) {
  const w = oldWorld(id);
  if (!w || w.spare !== 1) return false;
  OLD_WORLDS = OLD_WORLDS.filter(x => x !== w);
  storeOldWorlds();
  return true;
}
// A world file or code from before 1.12 (FTW1Z. and the world gzipped, in base64; FTW1. without compression):
// its names still load. { names } or { err } to read out.
const isWorldCode = text => /FTW1Z?\.[A-Za-z0-9+/]/.test(String(text || "").slice(0, 400));
async function worldCodeNames(text) {
  const m = String(text || "").replace(/\s+/g, "").match(/FTW1(Z?)\.([A-Za-z0-9+/]+=*)/), bad = { err: "That file is incomplete or damaged. Make sure you have all of it." };
  if (!m) return bad;
  let d;
  try {
    let bytes = b64ToBytes(m[2]);
    if (m[1]) {
      if (typeof DecompressionStream !== "function") return { err: "This browser can't open that file. The latest Safari, Chrome, Edge or Firefox can." };
      bytes = await pipeBytes(bytes, new DecompressionStream("gzip"));
    }
    d = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { return bad; }
  if (!d || d.fts !== "world" || !d.names) return bad;
  return { names: Object.assign(normNames(d.names), { lay: d.lay === 2 ? 2 : 1 }) };
}

/* ---------- Five careers ---------- */
// The career you're playing is the save the game has always kept, and APP.slot says which slot it is.
// The others are put away under their own keys. SLOTS: { n: a line about the career, for the Careers
// screen }.
let SLOTS = {};
function readSlots() {
  let ls = null;
  try { ls = localStorage.getItem(SLOTS_KEY); } catch (e) { /* none */ }
  try { const d = JSON.parse(newerSave(ls, idbLoaded.slots) || "null"); SLOTS = d && d.slots && typeof d.slots === "object" ? d.slots : {}; } catch (e) { SLOTS = {}; }
}
function storeSlots() { try { storeText(SLOTS_KEY, JSON.stringify({ at: Date.now(), slots: SLOTS })); } catch (e) { /* best-effort */ } }
// What the Careers screen says about the career you're playing
function slotSummaryNow() {
  if (!CAREER) return { empty: true };
  const c = CAREER.coach, me = SEASON && SEASON.myId ? SEASON.schools[SEASON.myId] : null;
  return { coach: c && c.last ? coachFullName(c) : "", age: c ? coachAge(c) : null, school: me ? schoolName(me) : "", wait: !!CAREER.wait,
    year: SEASON ? SEASON.year : null, seasons: CAREER.seasons.length, names: namesCount(), at: Date.now() };
}
// Puts the career you're playing away in its slot
function parkCurrent() {
  const n = APP.slot || 1;
  if (!CAREER) { delete SLOTS[n]; storeSlots(); return; }
  let text;
  try { text = JSON.stringify(currentSave()); } catch (e) { return; }
  storeText(slotKey(n), text);
  SLOTS[n] = slotSummaryNow();
  storeSlots();
}
// The newest copy of a slot's save: localStorage, IndexedDB or the app's own file
function readSlot(n) {
  let ls = null;
  try { ls = localStorage.getItem(slotKey(n)); } catch (e) { /* none */ }
  const idb = typeof indexedDB !== "undefined" && indexedDB ? idbGet(slotKey(n)).catch(() => null) : Promise.resolve(null);
  return Promise.all([idb, nativeRead(slotKey(n))]).then(([a, b]) => newerSave(newerSave(ls, a), b) || null);
}
// Puts the game in place: the save's app, game, season, career and worlds, and its names
function applySave(d) {
  APP = d.app; S = d.game && d.game.teams ? d.game : null; SEASON = d.season || null; CAREER = d.career || null; OTHER = d.other || null; THIRD = d.third || null;
  settleNames(d.names);
  nameAll();
  if (!APP.ex) newExhibition();
  relinkCareer();
  if (SEASON && isMyGame() && S.phase === "final") recordMyGame();
  recordCareerSeason();
}
// Switches to the career in slot n: the one you're playing is put away first. done(msg) when it's in.
function switchSlot(n, done) {
  if (n === APP.slot || !SLOTS[n] || SLOTS[n].empty) { done("That career isn't there."); return; }
  readSlot(n).then(text => {
    let d = null;
    try { d = JSON.parse(text || "null"); } catch (e) { d = null; }
    const r = d ? checkSave(d) : { err: "That career couldn't be found on this device." };
    if (r.err) { done(r.err); return; }
    parkCurrent();
    applySave(r.save);
    APP.slot = n; APP.screen = "home"; helpOpen = false;
    save();
    done(`Playing career ${n}: ${saveSummary(currentSave())}.`);
  }, () => done("That career couldn't be read."));
}
// A new career in an empty slot: the one you're playing is put away first, and its names with it
function newInSlot(n) {
  if (n < 1 || n > SLOT_COUNT || n === APP.slot || (SLOTS[n] && !SLOTS[n].empty)) return false;
  parkCurrent();
  S = null; SEASON = null; CAREER = null; OTHER = null; THIRD = null; NAMES = newNames(); namesNow(); storeNames();
  APP = { v: 1, screen: "newcoach", ex: null, view: null, slot: n, coachDraft: newDraft() };
  newExhibition();
  draftErr = false;
  save();
  return true;
}
// Deletes a career put away in a slot (the one you're playing starts over from Start a new career)
function deleteSlot(n) {
  if (n === APP.slot || !SLOTS[n]) return false;
  try { localStorage.removeItem(slotKey(n)); } catch (e) { /* fine */ }
  if (typeof indexedDB !== "undefined" && indexedDB) idbWrite(slotKey(n), "");
  nativeWrite(slotKey(n), "");
  delete SLOTS[n];
  storeSlots();
  return true;
}

/* ---------- Age ---------- */
// A coach keeps the year he was born, so his age goes up with every season. Age never changes a rating
// or a job: it's just a number (Christopher's decision, December 2026).
const ageYear = () => (SEASON && SEASON.year) || thisYear();
const coachAge = c => (c && c.born != null ? ageYear() - c.born : null);
const cleanAge = v => clamp(Math.round(+v || 0), AGE_MIN, AGE_MAX);
function setCoachAge(c, v) {
  const n = Math.round(+v);
  if (!c || !isFinite(n) || n < AGE_MIN || n > 90) return false;
  c.born = ageYear() - n;
  return true;
}
// A coach from before ages: 35 in his first season
function legacyBorn(career, se) {
  const first = career.seasons && career.seasons[0] && career.seasons[0].year;
  return (first || (se && (se.year0 || se.year)) || thisYear()) - AGE_LEGACY;
}

/* ---------- Retirement ---------- */
// CAREER.retire is the year your coach retires after. It takes effect when the year turns over, after
// the offseason. Any time is fine to set it, or to take it back.
const retiring = () => !!(CAREER && CAREER.retire != null);
function setRetire(on) {
  if (!CAREER || !SEASON || CAREER.wait) return false;
  if (on) CAREER.retire = SEASON.year; else delete CAREER.retire;
  return true;
}
// A record of a coach for the coaches page
function hallEntry(K, lastYear) {
  const c = K.coach, ss = K.seasons || [];
  const tot = ss.reduce((t, x) => ({ w: t.w + (x.w || 0), l: t.l + (x.l || 0), t: t.t + (x.t || 0) }), { w: 0, l: 0, t: 0 });
  const schools = [];
  ss.forEach(x => { if (x.school && !schools.includes(x.school)) schools.push(x.school); });
  const ratings = {};
  COACH_RATINGS.forEach(([k]) => { if (c[k] != null) ratings[k] = c[k]; });
  return { first: c.first || "", last: c.last || "", bg: c.bg || "", born: c.born != null ? c.born : null, from: ss.length ? ss[0].year : null, to: lastYear, honors: clone(K.honors || []),
    age: c.born != null ? lastYear - c.born : null, seasons: clone(ss), w: tot.w, l: tot.l, t: tot.t,
    titles: ss.filter(x => x.champ).map(x => ({ year: x.year, school: x.school, lvl: x.lvl || "hs", cls: x.cls || "" })),
    schools, earned: K.earned || 0, xp: K.xpAll || 0, off: c.off_style || "", def: c.def_style || "", ratings };
}
// When the year turns over with your coach retiring: he goes on the coaches page, his last school hires a
// new coach (a coordinator just leaves), and the state's high schools come in full, with a random 1A
// district at the pick for the next coach. Returns the record of the coach who retired.
function retireNow() {
  if (!CAREER || CAREER.retire == null) return null;
  const K = CAREER, lastYear = SEASON.year - 1, entry = hallEntry(K, lastYear), role = coordRole();
  // The Hall of Fame, for a great career (Milestone 14: scout14.js)
  if (hofCoach(K.coach, entry.w, entry.titles.length)) entry.hof = 1;
  const id = SEASON.myId, me = id ? SEASON.schools[id] : null;
  K.job = null;
  if (me && !role) {
    me.coach = outsideCoach(me);
    SEASON.myId = null;
    applyCoach(me);
  }
  SEASON.myId = null;
  successorWorld();
  CAREER = { v: 1, coach: K.coach, seasons: K.seasons, hall: (K.hall || []).concat([entry]), wait: true, xp: 0 };
  // (God mode is the career's, and stays with it: god.js)
  if (K.god) CAREER.god = true;
  return entry;
}
// The state's high schools as the world you're in, waiting at the pick: eight 1A schools in a district
// picked at random, in the year that's starting
function successorWorld() {
  const H = hsWorld(), leaving = SEASON;
  const toPaper = W => W.districts.forEach(d => d.ids.forEach(x => {
    const o = W.schools[x];
    if (!isFull(o)) return;
    const sum = isPro(o.cls) ? proToPaper(o) : schoolSummary(o);
    if (!isPro(o.cls)) sum.rating = o.lvl === "col" ? colRating(o, W.year) : schoolRating(o);
    W.schools[x] = sum;
  }));
  toPaper(leaving);
  leaving.myId = null;
  if (leaving !== H) {
    if (leaving.lvl === "col" || leaving.lvl === "pro") leaving.districts = [{ n: 1, ids: [] }];
    SEASON = H;
    arrangeWorlds([leaving, OTHER, THIRD].filter(w => w && w !== H));
  }
  const g = dice(hashSeed(`${SEASON.world}:${SEASON.year}:next-coach:${(CAREER.hall || []).length}`)), d = g.i(1, DISTRICTS);
  Object.assign(SEASON, { cls: "1A", district: d, districts: classDistricts("1A"), myId: null, week: 1, phase: "pick", camp: 0, pre: PRESEASON_WEEKS, cpuWeek: -PRESEASON_WEEKS,
    bracket: null, champion: null, champs: null, stats: {}, news: {}, plan: newPlan(), practice: null, film: null, injLog: {}, summer: newSummer(), halls: null,
    yearReport: null, market: null, review: null, books: null, expect: null, xp: [] });
  delete SEASON.gplan;
  SEASON.weeks = makeSchedule(SEASON.districts, dice(SEASON.seed ^ 0x5eed), SEASON.world);
  SEASON.districts[d - 1].ids.forEach(x => {
    const sum = SEASON.schools[x];
    if (isFull(sum)) return;
    const b = rebuildSchool(sum, 0);
    SEASON.schools[x] = Object.assign({}, sum, { players: b.players, depth: b.depth, mastery: b.mastery });
  });
  REBUILT.clear();
  setExpectations("1A");
}
// The next coach: everything new but the teams, their names and the coaches page. He starts at the pick.
function makeSuccessor(first, last, bg, off, def, age) {
  const keep = Object.assign({ hall: CAREER.hall || [] }, CAREER.god ? { god: true } : {}), from = CAREER.from;
  newCareer(first, last, bg, off, def);
  // (the same career, so it started when the first coach did: unlock.js)
  if (from) keep.from = from; else delete CAREER.from;
  Object.assign(CAREER, keep);
  CAREER.coach.born = SEASON.year - cleanAge(age);
  return CAREER;
}
/* ---------- Start anywhere (Milestone 10) ---------- */
// Your first job can be any high school, college program or pro team, while the state waits at the
// pick. Your reputation starts at the bar for that job, so the job market sees you belonging there;
// your ratings start where every new head coach's do. A pro job starts without control of the roster.
function startAt(id) {
  if (!CAREER || CAREER.wait || !SEASON || SEASON.phase !== "pick" || SEASON.lvl) return false;
  const hit = findNamed(id);
  if (!hit) return false;
  const [W, s] = hit, lv = worldLvl(W);
  if (lv === "hs") {
    if (s.cls !== SEASON.cls || s.district !== SEASON.district) {
      // The district waiting at the pick goes back to paper, and this one comes in full, with its class's schedule
      SEASON.districts[SEASON.district - 1].ids.forEach(x => { const o = SEASON.schools[x]; if (isFull(o)) { const sum = schoolSummary(o); sum.rating = schoolRating(o); SEASON.schools[x] = sum; } });
      Object.assign(SEASON, { cls: s.cls, district: s.district, districts: classDistricts(s.cls) });
      SEASON.districts[s.district - 1].ids.forEach(x => { const sum = SEASON.schools[x]; if (isFull(sum)) return; const b = rebuildSchool(sum, 0); SEASON.schools[x] = Object.assign({}, sum, { players: b.players, depth: b.depth, mastery: b.mastery }); });
      SEASON.weeks = makeSchedule(SEASON.districts, dice(SEASON.seed ^ hashSeed(`${s.cls}:start`)), SEASON.world);
      REBUILT.clear();
      setExpectations();
    }
    CAREER.rep = Math.max(REP_START, Math.round(jobBar(SEASON.schools[id])));
    return pickSchool(id);
  }
  if (lv === "col") CAREER.crep = Math.max(CREP_START, Math.round(COL_JOB_BAR[s.cls] + .2 * Math.max(0, s.trad - 50)));
  else { CAREER.crep = Math.max(CAREER.crep || 0, COL_TO_PRO); CAREER.prep = Math.max(PREP_START, Math.round(REP_BAR.PRO + .2 * Math.max(0, s.trad - 50))); }
  CAREER.next = { lvl: lv, id, ctl: false };
  switchWorlds();
  if (lv === "col") recBoard();
  return true;
}
// Every coach this career has had, the one coaching now first, then the retired ones, latest first
function allCoaches() {
  if (!CAREER) return [];
  const out = [];
  if (!CAREER.wait && CAREER.coach) out.push(Object.assign(hallEntry(CAREER, SEASON ? SEASON.year : thisYear()), { now: true }));
  (CAREER.hall || []).slice().reverse().forEach((h, i) => out.push(Object.assign({}, h, { idx: CAREER.hall.length - 1 - i })));
  return out;
}
