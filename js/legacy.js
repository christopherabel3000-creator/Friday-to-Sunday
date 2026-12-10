// Friday to Sunday: your worlds, your five careers, and a coach's whole life (Milestone 9).
// A world is the seed every school in it is built from, with its name and the names you've given its
// schools, so careers can share one and it can be downloaded and shared. Up to five careers are kept
// at once. A coach has an age, can retire, and goes on the world's coaches page before the next coach
// starts at the bottom.
"use strict";

const WORLDS_KEY = "friday-to-sunday-worlds", SLOTS_KEY = "friday-to-sunday-slots", SLOT_COUNT = 5;
const slotKey = n => `friday-to-sunday-slot-${n}`;
const WORLD_NAME_LEN = 30, AGE_MIN = 22, AGE_MAX = 75, AGE_START = 30, AGE_LEGACY = 35;

/* ---------- Worlds ---------- */
// WORLDS: [{ id, name, seed, names, at }], kept on the device like a save (store.js)
let WORLDS = [];
let worldsRead = false;
const worldById = id => WORLDS.find(w => w.id === id) || null;
const cleanWorldName = v => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, WORLD_NAME_LEN);
function newWorldId() {
  let id;
  do { id = "w" + randKey().slice(0, 8).toLowerCase(); } while (worldById(id));
  return id;
}
// "World 2": the first number no world of yours has
function nextWorldName() {
  for (let n = 1; ; n++) { const nm = `World ${n}`; if (!WORLDS.some(w => w.name === nm)) return nm; }
}
function uniqueWorldName(nm) {
  if (!WORLDS.some(w => w.name === nm)) return nm;
  for (let n = 2; ; n++) { const x = `${nm} ${n}`; if (!WORLDS.some(w => w.name === x)) return x; }
}
function readWorlds() {
  let ls = null;
  try { ls = localStorage.getItem(WORLDS_KEY); } catch (e) { /* none */ }
  try {
    const d = JSON.parse(newerSave(ls, idbLoaded.worlds) || "null");
    WORLDS = d && Array.isArray(d.list) ? d.list.filter(w => w && w.id && typeof w.seed === "number").map(w => ({ id: String(w.id), name: cleanWorldName(w.name) || "World", seed: w.seed >>> 0, names: normNames(w.names), at: w.at || 0, lay: w.lay === 2 ? 2 : 1 })) : [];
  } catch (e) { WORLDS = []; }
  worldsRead = true;
}
function storeWorlds() {
  try { storeText(WORLDS_KEY, JSON.stringify({ at: Date.now(), list: WORLDS })); } catch (e) { /* best-effort */ }
}
function addWorld(w) {
  // (its college layout: 1 unless it says otherwise, cworld.js COL_LAYOUTS)
  const W = { id: w.id && !worldById(w.id) ? w.id : newWorldId(), name: uniqueWorldName(cleanWorldName(w.name) || nextWorldName()), seed: w.seed >>> 0, names: normNames(w.names), at: Date.now(), lay: w.lay === 2 ? 2 : 1 };
  WORLDS.push(W);
  storeWorlds();
  return W;
}
// The seed of the world you're in: every season carries it as world
const careerSeed = () => { const w = [SEASON, OTHER, THIRD].find(x => x && x.world != null); return w ? w.world : null; };
const curWorld = () => (CAREER && CAREER.world ? worldById(CAREER.world) : null);
// What a save carries of its world, so a save code brings it along
const worldInfo = () => { const W = curWorld(); return W ? { id: W.id, name: W.name, seed: W.seed, lay: W.lay || 1 } : null; };
// Two names lists in one: the first one's names win, and the second fills in what it doesn't have
// (rivalry names go together the same way; swaps come from the first list, or the second if it has none)
function mergeNames(a, b) {
  const out = normNames(a), x = normNames(b);
  for (const id in x.s) { const own = out.s[id] || {}; for (const k in x.s[id]) if (own[k] == null) own[k] = x.s[id][k]; out.s[id] = own; }
  ["c", "b", "l", "r"].forEach(k => { for (const id in x[k]) if (!out[k][id]) out[k][id] = x[k][id]; });
  if (!out.x.length && x.x.length) out.x = x.x;
  return out;
}
// After a career is loaded (at startup, from a slot, or from a save code): the career belongs to a world,
// and the names in play are that world's. A career from before worlds becomes one, named My world, with
// the names it had.
function settleWorld(saveNames, saveWorld) {
  if (!worldsRead) readWorlds();
  if (!CAREER) {
    if (saveNames) adoptNames(saveNames);
    // Names typed before there were worlds, with no career: kept as a world of their own
    if (!WORLDS.length && namesCount()) addWorld({ name: "My world", seed: newSeed(), names: NAMES });
    return;
  }
  let W = CAREER.world ? worldById(CAREER.world) : null;
  if (!W && saveWorld && saveWorld.id) W = worldById(saveWorld.id) || addWorld({ id: saveWorld.id, name: saveWorld.name, seed: saveWorld.seed, names: saveNames, lay: saveWorld.lay || colLayFor(saveWorld.seed) });
  if (!W) {
    const seed = careerSeed();
    W = (seed != null && WORLDS.find(w => w.seed === seed)) || addWorld({ name: WORLDS.length ? nextWorldName() : "My world", seed: seed != null ? seed : newSeed(), names: mergeNames(NAMES, saveNames), lay: seed != null ? colLayFor(seed) : 1 });
  }
  CAREER.world = W.id;
  NAMES = mergeNames(W.names, saveNames);
  W.names = normNames(NAMES);
  storeWorlds();
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(NAMES)); } catch (e) { /* best-effort */ }
}
// A rename goes into the world of the career you're in (names.js calls this)
function worldNamesChanged() {
  const W = curWorld();
  if (!W) return;
  W.names = normNames(NAMES); W.at = Date.now();
  storeWorlds();
}
// The careers in each world: the one you're playing and the ones put away
function careersIn(id) {
  const out = [];
  for (let n = 1; n <= SLOT_COUNT; n++) {
    const x = n === APP.slot ? slotSummaryNow() : SLOTS[n];
    if (x && !x.empty && x.world === id) out.push(n);
  }
  return out;
}
function renameWorld(id, v) {
  const W = worldById(id), t = cleanWorldName(v);
  if (!W || !t) return false;
  W.name = t; W.at = Date.now();
  storeWorlds();
  return true;
}
function deleteWorld(id) {
  const W = worldById(id);
  if (!W || careersIn(id).length) return false;
  WORLDS = WORLDS.filter(w => w !== W);
  storeWorlds();
  return true;
}
// A world as a code: FTW1Z. and the world gzipped, in base64 (FTW1. without compression), like a save code
const WORLD_HEAD = "FTW1.", WORLD_HEAD_Z = "FTW1Z.";
const worldData = W => ({ fts: "world", v: 1, id: W.id, name: W.name, seed: W.seed, names: W.names, lay: W.lay || 1 });
async function encodeWorld(W) {
  const bytes = new TextEncoder().encode(JSON.stringify(worldData(W)));
  if (typeof CompressionStream === "function") {
    try { return WORLD_HEAD_Z + bytesToB64(await pipeBytes(bytes, new CompressionStream("gzip"))); } catch (e) { /* the plain code below */ }
  }
  return WORLD_HEAD + bytesToB64(bytes);
}
// { world } or { err } to read out
async function decodeWorld(text) {
  const m = String(text || "").replace(/\s+/g, "").match(/FTW1(Z?)\.([A-Za-z0-9+/]+=*)/);
  if (!m) return { err: "That doesn't look like a Friday to Sunday world. A world code starts with FTW1 and a period. Make sure you copied all of it." };
  let d;
  try {
    let bytes = b64ToBytes(m[2]);
    if (m[1]) {
      if (typeof DecompressionStream !== "function") return { err: "This browser can't open that world code. The latest Safari, Chrome, Edge or Firefox can." };
      bytes = await pipeBytes(bytes, new DecompressionStream("gzip"));
    }
    d = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { return { err: "That world code is incomplete or damaged. Make sure you copied all of it." }; }
  return checkWorld(d);
}
function checkWorld(d) {
  if (!d || d.fts !== "world" || d.v !== 1 || typeof d.seed !== "number") return { err: "That isn't a Friday to Sunday world." };
  return { world: { id: typeof d.id === "string" && /^[a-z0-9]{2,20}$/.test(d.id) ? d.id : null, name: cleanWorldName(d.name) || "Shared world", seed: d.seed >>> 0, names: normNames(d.names), lay: d.lay === 2 ? 2 : 1 } };
}
// Loads a world: a new one is added; one you have already (the same world, by its id) takes the
// loaded names, keeping any of yours it doesn't have. Returns { msg, id }.
function takeWorld(w) {
  const have = w.id ? worldById(w.id) : null;
  if (have) {
    have.names = mergeNames(w.names, have.names); have.at = Date.now();
    storeWorlds();
    if (curWorld() === have) { NAMES = normNames(have.names); try { localStorage.setItem(NAMES_KEY, JSON.stringify(NAMES)); } catch (e) { /* fine */ } nameAll(); }
    return { id: have.id, msg: `Updated ${have.name} with the names in that world: ${plural(namesCountOf(have.names), "name")} now.` };
  }
  const W = addWorld(w);
  return { id: W.id, msg: `Added ${W.name}, with ${plural(namesCountOf(W.names), "name")}. Start a career in it from the Careers screen.` };
}
const namesCountOf = n => ["s", "c", "b", "l", "r"].reduce((t, k) => t + Object.keys((n && n[k]) || {}).length, 0) + ((n && n.x) || []).length;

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
  const c = CAREER.coach, me = SEASON && SEASON.myId ? SEASON.schools[SEASON.myId] : null, W = curWorld();
  return { coach: c && c.last ? coachFullName(c) : "", age: c ? coachAge(c) : null, school: me ? schoolName(me) : "", wait: !!CAREER.wait,
    year: SEASON ? SEASON.year : null, seasons: CAREER.seasons.length, world: CAREER.world || null, wname: W ? W.name : "", at: Date.now() };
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
// Puts the game in place: the save's app, game, season, career and worlds, and its world's names
function applySave(d) {
  APP = d.app; S = d.game && d.game.teams ? d.game : null; SEASON = d.season || null; CAREER = d.career || null; OTHER = d.other || null; THIRD = d.third || null;
  settleWorld(d.names, d.world);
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
// A new career in an empty slot: the one you're playing is put away first
function newInSlot(n) {
  if (n < 1 || n > SLOT_COUNT || n === APP.slot || (SLOTS[n] && !SLOTS[n].empty)) return false;
  parkCurrent();
  S = null; SEASON = null; CAREER = null; OTHER = null; THIRD = null;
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
  CAREER = { v: 1, coach: K.coach, seasons: K.seasons, hall: (K.hall || []).concat([entry]), world: K.world, wait: true, xp: 0 };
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
// The next coach: everything new but the world and its coaches page. He starts at the pick.
function makeSuccessor(first, last, bg, off, def, age) {
  const keep = Object.assign({ hall: CAREER.hall || [], world: CAREER.world }, CAREER.god ? { god: true } : {});
  newCareer(first, last, bg, off, def);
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
// Every coach in this career's world, the one coaching now first, then the retired ones, latest first
function allCoaches() {
  if (!CAREER) return [];
  const out = [];
  if (!CAREER.wait && CAREER.coach) out.push(Object.assign(hallEntry(CAREER, SEASON ? SEASON.year : thisYear()), { now: true }));
  (CAREER.hall || []).slice().reverse().forEach((h, i) => out.push(Object.assign({}, h, { idx: CAREER.hall.length - 1 - i })));
  return out;
}
