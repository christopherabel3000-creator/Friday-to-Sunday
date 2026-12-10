// Friday to Sunday: rivalries, conference swaps and your non-conference schedule (Milestone 10).
// Every school starts with a rival rolled from the world's seed, and rivalries can be named, started and
// ended (names.js keeps those). Rivals play every year. College programs can swap places, from the next
// season, and a college head coach picks his own non-conference opponents for next season.
"use strict";

/* ---------- The shape of each world ---------- */
// The same in every career: college ids in order of level and conference (cworld.js genColWorld), high
// school ids by class, district and school (season.js), pro teams four to a division (pworld.js)
const COL_BASE = {};
function colBase(lay) {
  lay = COL_LAYOUTS[lay] ? lay : 1;
  if (COL_BASE[lay]) return COL_BASE[lay];
  const conf = {}, cls = {}, confs = [], indep = {};
  let n = 0, ci = 0;
  COL_ORDER.forEach(c => {
    colSizes(c, lay).forEach(size => {
      const k = size < 0 ? null : { id: `k${ci++}`, cls: c, ids: [] };
      if (k) confs.push(k);
      for (let j = 0; j < Math.abs(size); j++) { const id = `c${n++}`; conf[id] = k ? k.id : ""; cls[id] = c; if (k) k.ids.push(id); else (indep[c] = indep[c] || []).push(id); }
    });
  });
  return (COL_BASE[lay] = { conf, cls, confs, indep });
}
// A high school's class, district and place from its id: "4Ad3s5" is 4A, District 3, school 5
function hsParts(id) { const m = /^(\dA)?d(\d+)s(\d+)$/.exec(String(id)); return m ? { cls: m[1] || "1A", d: +m[2], k: +m[3] } : null; }
const proBaseDiv = id => `pd${Math.floor(+String(id).slice(1) / 4)}`;
const rvLvlOf = id => /^c\d+$/.test(id) ? "col" : /^p\d+$/.test(id) ? "pro" : hsParts(id) ? "hs" : "";
const worldLvl = W => (W && W.lvl === "col" ? "col" : W && W.lvl === "pro" ? "pro" : "hs");
const worldOfLvl = lv => [SEASON, OTHER, THIRD].find(W => W && W.schools && worldLvl(W) === lv) || null;
// Two high school districts meet in a non-district week when both are 1 to 4 or both 5 to 8
const districtsMeet = (d1, d2) => d1 === d2 || ((d1 - 1) ^ (d2 - 1)) < 4;

/* ---------- Trophy names ---------- */
// Made up, and never a real rivalry's: "the Copper Kettle"
const RV_ADJ = ["Iron", "Copper", "Brass", "Silver", "Golden", "Old", "Red", "Cedar", "Granite", "Bronze", "Steel", "Prairie", "River", "Hickory", "Pine", "Stone"];
const RV_OBJ = ["Lantern", "Kettle", "Spur", "Anvil", "Bell", "Paddle", "Cannon", "Plow", "Saddle", "Horseshoe", "Helmet", "Bucket", "Lamp", "Key", "Compass", "Whistle",
  "Rail Spike", "Lunch Pail", "Mallet", "Weather Vane"];
const RV_MAX = 2;

/* ---------- The rivalries from the seed ---------- */
// High schools: districts 1 and 2, 3 and 4, 5 and 6, 7 and 8 pair up, school by school (they meet in
// week 1). College: programs pair up within each conference, and the odd ones out and the independents
// pair up across conferences at their level. Pros: two pairs in each division. [{ a, b, nm }]
const RV_GEN = new Map();
function rvGenerated(lv, seed) {
  const lay = lv === "col" ? colLayFor(seed) : 0, key = `${lv}:${seed}:${lay}`;
  if (RV_GEN.has(key)) return RV_GEN.get(key);
  const out = [], pair = (a, b) => out.push({ a, b });
  if (lv === "hs") {
    CLASSES.forEach(cls => [1, 3, 5, 7].forEach(d => {
      const A = [], B = [];
      for (let k = 1; k <= PER_DISTRICT; k++) { A.push(schoolIdOf(cls, d, k)); B.push(schoolIdOf(cls, d + 1, k)); }
      const sh = dice(hashSeed(`${seed}:${cls}:${d}:rivals`)).shuffle(B);
      A.forEach((id, k) => pair(id, sh[k]));
    }));
  } else if (lv === "col") {
    const base = colBase(lay), pool = {};
    base.confs.forEach(c => {
      const sh = dice(hashSeed(`${seed}:${c.id}:rivals`)).shuffle(c.ids);
      for (let k = 0; k + 1 < sh.length; k += 2) pair(sh[k], sh[k + 1]);
      if (sh.length % 2) (pool[c.cls] = pool[c.cls] || []).push(sh[sh.length - 1]);
    });
    COL_ORDER.forEach(cls => {
      const sh = dice(hashSeed(`${seed}:${cls}:rivals`)).shuffle((pool[cls] || []).concat(base.indep[cls] || []));
      for (let k = 0; k + 1 < sh.length; k += 2) pair(sh[k], sh[k + 1]);
    });
  } else if (lv === "pro") {
    for (let d = 0; d < 8; d++) {
      const sh = dice(hashSeed(`${seed}:pd${d}:rivals`)).shuffle([0, 1, 2, 3].map(k => `p${d * 4 + k}`));
      pair(sh[0], sh[1]); pair(sh[2], sh[3]);
    }
  }
  // Trophy names, none used twice at a level
  const used = new Set();
  out.forEach(r => {
    const g = dice(hashSeed(`${seed}:${rvKey(r.a, r.b)}:trophy`));
    let nm = "";
    for (let i = 0; i < 40 && (!nm || used.has(nm)); i++) nm = `the ${g.pick(RV_ADJ)} ${g.pick(RV_OBJ)}`;
    used.add(nm); r.nm = nm;
  });
  RV_GEN.set(key, out);
  return out;
}

/* ---------- The rivalries in play ---------- */
// The ones you've made or named come first; a school you've given a rival keeps only those, so its
// rivalry from the seed ends. Ended ones are gone. { pairs: [{ a, b, nm, ed }], by: { id: [pair] } }
const RV_LIST = new Map();
function rvList(lv, seed) {
  const edits = NAMES.r || {}, key = `${lv}:${seed}:${JSON.stringify(edits)}`;
  if (RV_LIST.has(key)) return RV_LIST.get(key);
  const pairs = [], mine = new Set();
  for (const k in edits) {
    const ids = rvKeyIds(k);
    if (!ids || rvLvlOf(ids[0]) !== lv || rvLvlOf(ids[1]) !== lv || edits[k] === "-") continue;
    pairs.push({ a: ids[0], b: ids[1], nm: edits[k], ed: true }); mine.add(ids[0]); mine.add(ids[1]);
  }
  rvGenerated(lv, seed).forEach(r => {
    const k = rvKey(r.a, r.b);
    if (edits[k] || mine.has(r.a) || mine.has(r.b)) return;
    pairs.push(r);
  });
  const by = {};
  pairs.forEach(r => { (by[r.a] = by[r.a] || []).push(r); (by[r.b] = by[r.b] || []).push(r); });
  const out = { pairs, by };
  if (RV_LIST.size > 12) RV_LIST.clear();
  RV_LIST.set(key, out);
  return out;
}
const rvOther = (r, id) => (r.a === id ? r.b : r.a);
// The rivalry between two schools in world W, or null
function rvPairIn(W, a, b) {
  if (!W || W.world == null) return null;
  return (rvList(worldLvl(W), W.world).by[a] || []).find(r => rvOther(r, a) === b) || null;
}
// A school's rivals in world W: [{ id, nm }]
const rvRivalsOf = (W, id) => (W && W.world != null ? (rvList(worldLvl(W), W.world).by[id] || []).map(r => ({ id: rvOther(r, id), nm: r.nm, ed: !!r.ed })) : []);
// The rivalry between two schools, wherever they are (names.js asks before loading one)
function rvNow(a, b) {
  const lv = rvLvlOf(a), W = lv && lv === rvLvlOf(b) ? worldOfLvl(lv) : null;
  return W ? rvPairIn(W, a, b) : null;
}
// Why two schools can't be rivals, or "" if they can
function rvCheckPair(a, b) {
  if (a === b) return "a school can't be its own rival";
  const lv = rvLvlOf(a);
  if (!lv || lv !== rvLvlOf(b)) return "rivals must both be high schools, both colleges or both pro teams";
  const W = worldOfLvl(lv);
  if (W && (!W.schools[a] || !W.schools[b])) return `there's no school ${!W.schools[a] ? a : b} in this world`;
  if (lv === "hs") {
    const x = hsParts(a), y = hsParts(b);
    if (x.cls !== y.cls || !districtsMeet(x.d, y.d)) return "high school rivals must be in one class, in districts that play each other: the same district, districts 1 to 4, or districts 5 to 8";
  }
  if (lv === "pro" && proBaseDiv(a) !== proBaseDiv(b)) return "pro rivals must share a division";
  return "";
}
// Starting a rivalry on the names screen: "" if it started, or why not
function startRivalry(a, b, nm) {
  const why = rvCheckPair(a, b);
  if (why) return capFirst(why) + ".";
  const key = rvKey(a, b), edits = NAMES.r || {};
  const many = id => Object.keys(edits).filter(x => x !== key && edits[x] !== "-" && x.split("|").includes(id)).length;
  if (many(a) >= RV_MAX || many(b) >= RV_MAX) return `A school can have at most ${RV_MAX} rivals. End one first.`;
  const t = cleanNameText(nm) || (rvNow(a, b) || {}).nm || `the ${["Rivalry", "Border War", "Backyard Brawl", "Showdown"][hashSeed(key) % 4]}`;
  nameRivalry(a, b, t);
  return "";
}

/* ---------- The series ---------- */
// W.hist.rv: { "a|b": { a: wins of the first school in the key, b: the other's, t: ties, ly: last year
// they met, lw: its winner, ls: its score } }. The season under way counts until it's put in the books.
function rvSeries(W, a, b) {
  const key = rvKey(a, b), [x, y] = key.split("|"), H = W && W.hist && W.hist.rv && W.hist.rv[key];
  const out = Object.assign({ a: 0, b: 0, t: 0, ly: null, lw: null, ls: "" }, H || {});
  if (W && !W.histDone) rvGamesIn(W).forEach(gm => { if (rvKey(gm.h, gm.a) === key) rvCount(out, x, gm, W.year); });
  return Object.assign(out, { x, y });
}
function rvCount(o, x, gm, year) {
  const w = winnerOf(gm);
  if (!w) o.t++; else if (w === x) o.a++; else o.b++;
  o.ly = year; o.lw = w || ""; o.ls = `${Math.max(gm.hs, gm.as)}-${Math.min(gm.hs, gm.as)}`;
}
// Every played game in a world's season, playoffs and the other high school classes too
function rvGamesIn(W) {
  const out = [];
  (W.weeks || []).forEach(wk => wk.games.forEach(gm => { if (played(gm)) out.push(gm); }));
  if (W.bracket) W.bracket.rounds.forEach(rd => rd.forEach(gm => { if (played(gm)) out.push(gm); }));
  (W.rvPaper || []).forEach(gm => out.push(gm));
  return out;
}
// "You lead the series 5-3" from school id's side
function rvSeriesText(W, id, o) {
  const se = rvSeries(W, id, o), mine = se.x === id ? se.a : se.b, theirs = se.x === id ? se.b : se.a, n = mine + theirs + se.t;
  if (!n) return "They haven't met yet in this world.";
  const rec = `${mine}-${theirs}${se.t ? `-${se.t}` : ""}`;
  const lead = mine > theirs ? `The ${schoolName(W.schools[id])} lead the series ${rec}` : mine < theirs ? `The ${schoolName(W.schools[o])} lead the series ${theirs}-${mine}${se.t ? `-${se.t}` : ""}` : `The series is tied, ${rec}`;
  return `${lead}. Last met in ${se.ly}: ${se.lw ? `the ${schoolName(W.schools[se.lw])} won ${se.ls}` : `a ${se.ls} tie`}.`;
}
// What a schedule or the week ahead says about a rivalry game: "Rivalry: the Copper Kettle" or ""
const rvTag = gm => { const r = gm && SEASON ? rvPairIn(SEASON, gm.h, gm.a) : null; return r ? `Rivalry: ${r.nm}` : ""; };
// A high school paper season's rivalry games, kept for the series (season.js playClassOnPaper)
function rvKeepPaper(se) {
  const list = [];
  (se.weeks || []).forEach(wk => wk.games.forEach(gm => { if (played(gm) && rvPairIn(se, gm.h, gm.a)) list.push({ h: gm.h, a: gm.a, hs: gm.hs, as: gm.as }); }));
  if (se.bracket) se.bracket.rounds.forEach(rd => rd.forEach(gm => { if (played(gm) && rvPairIn(se, gm.h, gm.a)) list.push({ h: gm.h, a: gm.a, hs: gm.hs, as: gm.as }); }));
  return list;
}

/* ---------- Rivals on the schedule ---------- */
// High school: in a week when two districts meet, each school's rival from the other district lines up
// across from it (season.js makeSchedule)
function rvAlign(A, B, rv) {
  const inB = new Set(B), fixed = new Set();
  A.forEach((id, k) => {
    const o = (rv.by[id] || []).map(r => rvOther(r, id)).find(x => inB.has(x) && !fixed.has(x));
    if (!o) return;
    const j = B.indexOf(o);
    [B[k], B[j]] = [B[j], B[k]];
    fixed.add(o);
  });
}
// College: the rival pairs within one conference that can meet in round one (each program once)
function rvConfPairs(ids, rv) {
  const set = new Set(ids), used = new Set(), out = [];
  rv.pairs.forEach(r => { if (set.has(r.a) && set.has(r.b) && !used.has(r.a) && !used.has(r.b)) { out.push([r.a, r.b]); used.add(r.a); used.add(r.b); } });
  return out;
}
// The circle's order for a conference: rival pairs face each other in round one, which is played in the
// last week of conference play. An odd conference's bye faces the first slot.
function rvArrange(ids, pairs) {
  const odd = ids.length % 2, m = ids.length + odd, out = new Array(m), placed = new Set();
  let k = odd ? 1 : 0;
  pairs.forEach(([a, b]) => { if (k >= m / 2) return; out[k] = a; out[m - 1 - k] = b; placed.add(a); placed.add(b); k++; });
  if (odd) out[m - 1] = null;
  const rest = ids.filter(id => !placed.has(id));
  for (let i = 0; i < m; i++) if (out[i] === undefined) out[i] = rest.shift();
  return out;
}
// College rivals in different conferences (or independents): each program's first one only
function rvNonConfPairs(confOf, rv) {
  const used = new Set(), out = [];
  rv.pairs.forEach(r => {
    const ca = confOf(r.a), cb = confOf(r.b);
    if (ca === undefined || cb === undefined || (ca && ca === cb) || used.has(r.a) || used.has(r.b)) return;
    out.push(r); used.add(r.a); used.add(r.b);
  });
  return out;
}
// The week a non-conference rivalry is played every year (1 to 3, before any conference play), and who
// hosts it (home and home, year by year)
const rvWeekOf = key => 1 + (hashSeed(`${key}:week`) % 3);
const rvHost = (r, year) => ((year + hashSeed(rvKey(r.a, r.b))) % 2 ? r.a : r.b);
// Conference play's first week for a conference of n programs (cworld.js makeColSchedule)
const confFirstWeek = n => (n > 1 ? COL_REG - Math.min(n % 2 ? n : n - 1, CONF_GAMES) + 1 : COL_REG + 1);

/* ---------- Conference swaps ---------- */
// Every college program's conference and level with the world's swaps: from where it started (conf0
// and cls0, kept the first time it moves) and the swaps in order. { conf: { id }, cls: { id } }
function colTarget(W) {
  const conf = {}, cls = {};
  for (const id in W.schools) { const s = W.schools[id]; conf[id] = s.conf0 != null ? s.conf0 : s.conf; cls[id] = s.cls0 != null ? s.cls0 : s.cls; }
  (NAMES.x || []).forEach(([a, b]) => {
    if (conf[a] === undefined || conf[b] === undefined) return;
    [conf[a], conf[b]] = [conf[b], conf[a]]; [cls[a], cls[b]] = [cls[b], cls[a]];
  });
  return { conf, cls };
}
// Puts the swaps in place when a college season starts (newColSeason). Returns whether anything moved.
function colApplySwaps(W) {
  if (!W || !W.schools || !W.confs) return false;
  const T = colTarget(W);
  let moved = false;
  for (const id in W.schools) {
    const s = W.schools[id];
    if (s.conf === T.conf[id] && s.cls === T.cls[id]) continue;
    if (s.conf0 == null) { s.conf0 = s.conf; s.cls0 = s.cls; }
    s.conf = T.conf[id]; s.cls = T.cls[id]; moved = true;
  }
  if (moved) W.confs.forEach(c => { c.ids = Object.keys(W.schools).filter(id => W.schools[id].conf === c.id); });
  return moved;
}
// Where a swap leaves two programs next season: "Lakeshore State to the Heartland Conference (FBS), ..."
function swapText(W, a, b) {
  const T = colTarget(W), where = id => { const c = W.confs.find(x => x.id === T.conf[id]); return `${c ? `the ${c.name}` : "the independents"} (${levelName(T.cls[id])})`; };
  return `${W.schools[a].town} to ${where(a)}, and ${W.schools[b].town} to ${where(b)}`;
}

/* ---------- Your non-conference schedule ---------- */
// SEASON.nc: { id: your program, y: the season it's for, g: { week: [opponent, true if you host] } }
// Who can play whom: the FBS (power conferences and the rest) and the FCS; the FCS also Division II;
// Division II the FCS, itself and Division III; Division III Division II and itself
const NC_LEVELS = { P4: ["P4", "G5", "FCS"], G5: ["P4", "G5", "FCS"], FCS: ["P4", "G5", "FCS", "D2"], D2: ["FCS", "D2", "D3"], D3: ["D2", "D3"] };
const NC_RANK = { P4: 5, G5: 4, FCS: 3, D2: 2, D3: 1 }, NC_WORD = { P4: "power-conference", G5: "FBS", FCS: "FCS", D2: "Division II", D3: "Division III" };
// Next season, as the conferences will stand: { T, size: { conf: programs }, lock: { id: { w, o, nm, home } } }
function ncNext(W) {
  W = W || SEASON;
  const T = colTarget(W), size = {}, lock = {}, rv = rvList("col", W.world), year = W.year + 1;
  for (const id in T.conf) if (T.conf[id]) size[T.conf[id]] = (size[T.conf[id]] || 0) + 1;
  rvNonConfPairs(id => T.conf[id], rv).forEach(r => {
    const w = rvWeekOf(rvKey(r.a, r.b)), h = rvHost(r, year);
    lock[r.a] = { w, o: r.b, nm: r.nm, home: h === r.a }; lock[r.b] = { w, o: r.a, nm: r.nm, home: h === r.b };
  });
  return { T, size, lock };
}
const ncFirst = (N, id) => (N.T.conf[id] ? confFirstWeek(N.size[N.T.conf[id]]) : COL_REG + 1);
// Your weeks to fill next season: the ones before your conference play, but your rivalry's
const ncWeeks = (N, id) => { const out = [], lk = N.lock[id]; for (let w = 1; w < ncFirst(N, id); w++) if (!lk || lk.w !== w) out.push(w); return out; };
function ncPlan() {
  const me = SEASON && SEASON.myId;
  if (!me || SEASON.lvl !== "col") return null;
  if (!SEASON.nc || SEASON.nc.id !== me || SEASON.nc.y !== SEASON.year + 1) SEASON.nc = { id: me, y: SEASON.year + 1, g: {} };
  return SEASON.nc;
}
// Can program o play yours in week w next season? { home: "home", "away" or "either" } or { why }
function ncCheck(N, me, o, w, plan) {
  const s = SEASON.schools[o], myCls = N.T.cls[me], oCls = N.T.cls[o];
  if (!s || o === me) return { why: "That's your own program." };
  if (N.T.conf[me] && N.T.conf[me] === N.T.conf[o]) return { why: `${s.town} is in your conference.` };
  if (!(NC_LEVELS[myCls] || []).includes(oCls)) return { why: `${capFirst(NC_WORD[oCls])} programs don't play ${NC_WORD[myCls]} programs.` };
  if (w >= ncFirst(N, o)) return { why: `${s.town} is in conference play that week.` };
  if (N.lock[o] && N.lock[o].w === w) return { why: `${s.town} plays its rivalry game that week.` };
  if (N.lock[me] && N.lock[me].o === o) return { why: `${s.town} is already your rival, every year.` };
  if (plan && Object.keys(plan.g).some(k => +k !== w && plan.g[k][0] === o)) return { why: `${s.town} is already on your schedule.` };
  return { home: NC_RANK[oCls] < NC_RANK[myCls] ? "home" : NC_RANK[oCls] > NC_RANK[myCls] ? "away" : "either" };
}
// Picks an opponent for week w: home true to host. Returns what to read out.
function ncPick(w, o, home) {
  const plan = ncPlan(), N = ncNext(), me = SEASON.myId;
  if (!plan || !ncWeeks(N, me).includes(w)) return "";
  const c = ncCheck(N, me, o, w, plan);
  if (c.why) return c.why;
  const h = c.home === "either" ? !!home : c.home === "home";
  plan.g[w] = [o, h];
  return `Week ${w}: ${h ? "home against" : "at"} the ${schoolName(SEASON.schools[o])}.`;
}
function ncClear(w) {
  const plan = ncPlan();
  if (!plan || !plan.g[w]) return "";
  delete plan.g[w];
  return `Week ${w} is open again. Your athletic director fills it.`;
}
// The picks that still fit when next season's schedule is made: [[week, host, visitor]]
function ncFixed(se, picks, me) {
  const out = [];
  if (!picks || !me || !se.schools[me]) return out;
  const size = {}, conf = id => se.schools[id].conf;
  for (const id in se.schools) if (conf(id)) size[conf(id)] = (size[conf(id)] || 0) + 1;
  const first = id => (conf(id) ? confFirstWeek(size[conf(id)]) : COL_REG + 1);
  for (const k in picks) {
    const w = +k, [o, home] = picks[k] || [], s = se.schools[o];
    if (!s || o === me || w < 1 || w >= first(me) || w >= first(o) || (conf(me) && conf(me) === conf(o)) || !(NC_LEVELS[se.schools[me].cls] || []).includes(s.cls)) continue;
    out.push(home ? [w, me, o] : [w, o, me]);
  }
  return out;
}
