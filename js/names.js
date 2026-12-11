// Friday to Sunday: names you choose (Milestone 4). Any school, high school or college, any college
// conference and any bowl can be renamed. The game itself ships only made-up names; the names you type
// are yours, kept on this device and in your saves, and can be copied out as a list and loaded back
// in, to share or to move to another device.
// Milestone 10: a school's prestige and color, rivalry names, and conference swaps go with the names,
// and a fill-in template lists every slot in the world, to fill in (by hand or with an AI chatbot) and
// load back, with a report of any line the game couldn't read.
"use strict";

/* ---------- The names ---------- */
// NAMES: { s: { id: { t: name, m: mascot, a: abbreviation, p: prestige, k: color } }, c: { id: name },
// b: { bowl's own name: name }, l: { league, bowl, A, P } (the pro league's name, its championship game
// and its two conferences), r: { "a|b": a rivalry's name, or "-" for one that was ended },
// x: [[a, b]] (college programs that swapped places, in order) }.
// School and conference ids follow the shape of the state and the college world (c0 is always the
// first program in the first power conference, d1s1 the first 1A school in District 1), so a list
// works in any career.
const NAMES_KEY = "friday-to-sunday-names", NAME_LEN = 40;
const newNames = () => ({ s: {}, c: {}, b: {}, l: {}, r: {}, x: [] });
let NAMES = newNames();
const LEAGUE_PARTS = { league: "Sunday League", bowl: "Sunday Bowl", A: "Atlantic", P: "Pacific" };
// A scoreboard abbreviation: letters, numbers and &, up to five, in capitals
const ABBR_LEN = 5;
const cleanAbbr = v => String(v == null ? "" : v).toUpperCase().replace(/[^A-Z0-9&]/g, "").slice(0, ABBR_LEN);
const cleanNameText = v => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_LEN);
// Prestige: a school's tradition, 1 to 99 (Milestone 10)
const PRESTIGE_MIN = 1, PRESTIGE_MAX = 99, SWAP_MAX = 300;
const cleanPrestige = v => { const n = Math.round(+v); return v !== "" && v != null && isFinite(n) && n >= PRESTIGE_MIN && n <= PRESTIGE_MAX ? n : null; };
// A color by name: one of the game's school colors, or a common name for one ("red" is Scarlet).
// "Crimson and White" takes the first color the game has. Returns [hex, name, family] or null.
const COLOR_SAME = { red: "Scarlet", blue: "Royal blue", royal: "Royal blue", "light blue": "Columbia blue", "sky blue": "Columbia blue", "carolina blue": "Columbia blue",
  "powder blue": "Columbia blue", "dark blue": "Navy", "navy blue": "Navy", gray: "Steel gray", grey: "Steel gray", silver: "Steel gray", charcoal: "Steel gray",
  "steel grey": "Steel gray", "dark green": "Forest green", "hunter green": "Forest green", "kelly green": "Green", yellow: "Gold", "old gold": "Gold", "vegas gold": "Gold",
  "burnt orange": "Orange", burgundy: "Maroon", garnet: "Maroon", wine: "Maroon", violet: "Purple", aqua: "Teal", turquoise: "Teal", "cardinal red": "Cardinal" };
function colorByName(v) {
  const t = String(v == null ? "" : v).toLowerCase().replace(/[^a-z&,/ ]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const parts = [t].concat(t.split(/\s+(?:and|&)\s+|\s*[,/]\s*/).map(x => x.trim()).filter(Boolean));
  for (const x of parts) {
    const c = SCHOOL_COLORS.find(y => y[1].toLowerCase() === x) || (COLOR_SAME[x] ? SCHOOL_COLORS.find(y => y[1] === COLOR_SAME[x]) : null);
    if (c) return c;
  }
  return null;
}
// A rivalry's key: its two ids in order, "c13|c0" as "c0|c13"
const rvKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const rvKeyIds = k => { const m = /^([A-Za-z0-9]+)\|([A-Za-z0-9]+)$/.exec(String(k)); return m && m[1] !== m[2] ? [m[1], m[2]] : null; };
const okId = v => typeof v === "string" && /^[A-Za-z0-9]{1,12}$/.test(v);
const namesEmpty = n => !n || (["s", "c", "b", "l", "r"].every(k => !Object.keys(n[k] || {}).length) && !(n.x || []).length);
function normNames(n) {
  const out = newNames();
  if (!n || typeof n !== "object") return out;
  for (const id in n.s || {}) {
    const x = n.s[id] || {}, t = cleanNameText(x.t), m = cleanNameText(x.m), a = cleanAbbr(x.a), p = cleanPrestige(x.p), k = colorByName(x.k), v = x.v === 1 || x.v === 0 ? x.v : null;
    if (t || m || a || p != null || k || v != null) out.s[id] = Object.assign(t ? { t } : {}, m ? { m } : {}, a ? { a } : {}, p != null ? { p } : {}, k ? { k: k[1] } : {}, v != null ? { v } : {});
  }
  for (const id in n.c || {}) { const t = cleanNameText(n.c[id]); if (t) out.c[id] = t; }
  for (const id in n.b || {}) { const t = cleanNameText(n.b[id]); if (t) out.b[id] = t; }
  for (const k in n.l || {}) { const t = cleanNameText(n.l[k]); if (t && k in LEAGUE_PARTS) out.l[k] = t; }
  for (const k in n.r || {}) { const ids = rvKeyIds(k), v = n.r[k] === "-" ? "-" : cleanNameText(n.r[k]); if (ids && v) out.r[rvKey(ids[0], ids[1])] = v; }
  (Array.isArray(n.x) ? n.x : []).slice(0, SWAP_MAX).forEach(p => { if (Array.isArray(p) && okId(p[0]) && okId(p[1]) && p[0] !== p[1]) out.x.push([p[0], p[1]]); });
  return out;
}
function loadNames() { try { const n = JSON.parse(localStorage.getItem(NAMES_KEY) || "null"); if (n) NAMES = normNames(n); } catch (e) { /* no names yet */ } }
// Names belong to the world of the career you're in (Milestone 9): a rename goes into that world too
function storeNames() { try { localStorage.setItem(NAMES_KEY, JSON.stringify(NAMES)); } catch (e) { /* best-effort */ } if (typeof worldNamesChanged === "function") worldNamesChanged(); }
// A save brings its names to the device: all of them to a device with none of its own, and otherwise
// whatever the device doesn't have yet (a name you've typed on the device stays)
function adoptNames(n) {
  if (namesEmpty(n)) return;
  if (namesEmpty(NAMES)) { NAMES = normNames(n); storeNames(); return; }
  const x = normNames(n);
  let added = 0;
  for (const id in x.s) { const own = NAMES.s[id] || {}; for (const k in x.s[id]) if (own[k] == null) { own[k] = x.s[id][k]; added++; } NAMES.s[id] = own; }
  ["c", "b", "l", "r"].forEach(k => { NAMES[k] = NAMES[k] || {}; for (const id in x[k]) if (!NAMES[k][id]) { NAMES[k][id] = x[k][id]; added++; } });
  if (!(NAMES.x || []).length && x.x.length) { NAMES.x = x.x; added++; }
  if (added) storeNames();
}

/* ---------- Applying them ---------- */
// Each school and conference keeps its own name (town0, mascot0, name0) the first time it's renamed,
// so a name can always go back. Colors keep theirs the same way (color0).
function nameSchool(s) {
  if (!s || !s.id) return;
  const x = NAMES.s[s.id];
  if (s.town0 == null && x && (x.t || x.m || x.a)) { s.town0 = s.town; s.mascot0 = s.mascot; }
  if (s.town0 != null) {
    if (s.abbr0 == null) s.abbr0 = s.abbr;
    s.town = (x && x.t) || s.town0; s.mascot = (x && x.m) || s.mascot0;
    // The abbreviation you gave it, or one made from its new name, or its own
    s.abbr = (x && x.a) || (x && x.t ? schoolAbbr(x.t) : s.abbr0);
  }
  if (x && x.k && s.color0 == null) { s.color0 = s.color; s.colorName0 = s.colorName; s.colorFam0 = s.colorFam; }
  if (s.color0 != null) {
    const c = x && x.k ? colorByName(x.k) : null;
    if (c) { s.color = c[0]; s.colorName = c[1]; s.colorFam = c[2]; } else { s.color = s.color0; s.colorName = s.colorName0; s.colorFam = s.colorFam0; }
  }
}
function nameConf(c) {
  if (!c) return;
  const x = NAMES.c[c.id];
  // A pro division goes by its conference's name ("Atlantic North") unless you've named it
  if (c.cls === "PRO" && c.cf) { const own = c.name0 != null ? c.name0 : c.name; c.name0 = own; c.name = x || `${PRO_CONF_SHORT[c.cf]} ${own.split(" ").pop()}`; return; }
  if (c.name0 == null && x) c.name0 = c.name;
  if (c.name0 != null) c.name = x || c.name0;
}
// A bowl by its own name, as you've named it
const bowlAs = b => (b && NAMES.b[b]) || b;
// (prestige set for a school applies once, when it's new or changed: applyPrestige)
function nameWorld(se) {
  if (!se || !se.schools) return;
  let moved = false;
  for (const id in se.schools) {
    const s = se.schools[id], x = NAMES.s[id];
    nameSchool(s);
    if (x && x.p != null && s.pEd !== x.p) { applyPrestige(se, s, x.p); moved = true; }
  }
  (se.confs || []).forEach(nameConf);
  (se.weeks || []).forEach(wk => wk.games.forEach(gm => { if (gm.bowl) { if (!gm.b0) gm.b0 = gm.bowl; gm.bowl = bowlAs(gm.b0); } }));
  if (moved && typeof REBUILT !== "undefined") REBUILT.clear();
}
// The pro league's own names, and the conference and round names that come from them (pworld.js)
const leagueName = k => NAMES.l[k] || LEAGUE_PARTS[k];
function nameLeague() {
  PRO_LEAGUE = `the ${leagueName("league")}`;
  PRO_BOWL = leagueName("bowl");
  PRO_ROUND_NAMES[4] = PRO_BOWL;
  PRO_CONF_IDS.forEach(cf => { PRO_CONF_SHORT[cf] = leagueName(cf); PRO_CONF_NAMES[cf] = `${leagueName(cf)} Conference`; });
}
function nameAll() {
  nameLeague();
  [SEASON, OTHER, THIRD].forEach(nameWorld);
  if (typeof COLLEGE_CACHE !== "undefined") COLLEGE_CACHE = null;
}

/* ---------- Prestige ---------- */
// A school's starting tradition in a new world is its prestige, where it has one (the high school,
// college and pro generators call this with what they rolled, and keep rolling the same dice, so
// every other school comes out as it always would)
const presetTrad = (id, rolled) => { const x = NAMES.s[id]; return x && x.p != null ? x.p : rolled; };
// Talent follows tradition at 6 points of level per 100 (years.js, cworld.js)
const prestigeShift = t => Math.round(((t == null ? 50 : t) - 50) * .06);
// A change of prestige in a career under way, once: the school's tradition takes it. A school you
// don't coach also has its classes, its talent and its boosters and facilities moved by what the change
// is worth; your own school keeps its players and its money.
function applyPrestige(W, s, p) {
  const prev = s.trad == null ? 50 : s.trad, d = prestigeShift(p) - prestigeShift(prev);
  s.trad = p; s.pEd = p;
  if (s.id === W.myId || isPro(s.cls)) return;
  if (s.bst != null) s.bst = clamp(Math.round((s.bst + BOOST_TRAD * (p - prev)) * 10) / 10, 0, 100);
  if (s.fac) { const nz = facNoise(s); s.fac = s.fac.map((v, k) => clamp(v + facAim(s, p, k, nz) - facAim(s, prev, k, nz), 1, 5)); }
  if (isFull(s)) return;
  s.trad0 = p;
  if (s.classes) for (const y in s.classes) s.classes[y] = Object.assign({}, s.classes[y], { lv: Math.round((s.classes[y].lv + d) * 10) / 10 });
  if (isCollege(s.cls)) { s.level = (s.level || 0) + d; s.rating = colRating(s, W.year); }
  else if (s.rating) s.rating = Object.assign({}, s.rating, { off: Math.round((s.rating.off + d) * 10) / 10, def: Math.round((s.rating.def + d) * 10) / 10 });
}
// The prestige box on the names screen: applied as typed, every time (a value equal to the one in
// place does nothing). An empty box takes the pin off and leaves the tradition where it is.
function setPrestige(id, v) {
  const hit = findNamed(id);
  if (!hit) return false;
  const [W, s] = hit, x = Object.assign({}, NAMES.s[id]), p = cleanPrestige(v);
  if (String(v).trim() === "") delete x.p;
  else if (p == null) return false;
  else { x.p = p; if (Math.round(s.trad) !== p || s.pEd !== p) applyPrestige(W, s, p); }
  if (Object.keys(x).length) NAMES.s[id] = x; else delete NAMES.s[id];
  if (typeof REBUILT !== "undefined") REBUILT.clear();
  storeNames();
  return true;
}
// A school, and the world it's in: [world, school] or null
function findNamed(id) {
  for (const W of [SEASON, OTHER, THIRD]) if (W && W.schools && W.schools[id]) return [W, W.schools[id]];
  return null;
}
// After prestige changes before a season has started, its expectations are made again
function refreshExpect() {
  [SEASON, OTHER, THIRD].forEach(W => {
    if (!W || !W.schools || !W.weeks || W.week > 1 || ["over", "offseason"].includes(W.phase)) return;
    if (W.weeks.some(wk => wk.games.some(played))) return;
    inWorld(W, W.lvl === "col" ? colSetExpectations : W.lvl === "pro" ? proSetExpectations : () => setExpectations());
  });
}

/* ---------- Renaming ---------- */
// An empty name (or the school's own) goes back to the school's own name
// (part "p" is prestige and "k" color: Milestone 10)
function renameSchool(id, part, v) {
  if (part === "p") return setPrestige(id, v);
  const hit = findNamed(id), s = hit && hit[1];
  if (!s || !["t", "m", "a", "k", "v"].includes(part)) return false;
  const x = Object.assign({}, NAMES.s[id]);
  // (a service academy: "yes", "no", or "auto" to go by its name)
  if (part === "v") { if (v === "yes") x.v = 1; else if (v === "no") x.v = 0; else delete x.v; }
  else if (part === "k") {
    const c = colorByName(v), own = s.colorName0 != null ? s.colorName0 : s.colorName;
    if (!c || c[1] === own) delete x.k; else x.k = c[1];
  } else {
    const t = cleanNameText(v);
    const own = part === "t" ? (s.town0 != null ? s.town0 : s.town) : part === "m" ? (s.mascot0 != null ? s.mascot0 : s.mascot) : (s.abbr0 != null ? s.abbr0 : s.abbr);
    const val = part === "a" ? cleanAbbr(v) : t;
    if (!val || val === own) delete x[part]; else x[part] = val;
  }
  if (Object.keys(x).length) NAMES.s[id] = x; else delete NAMES.s[id];
  nameSchool(s);
  if (typeof COLLEGE_CACHE !== "undefined") COLLEGE_CACHE = null;
  storeNames();
  return true;
}
// A college conference or a pro division
function renameConf(id, v) {
  const t = cleanNameText(v);
  let c = null;
  [SEASON, OTHER, THIRD].forEach(W => { if (W && !c) c = (W.confs || []).find(x => x.id === id); });
  if (!c) return false;
  if (!t || t === (c.name0 != null ? c.name0 : c.name)) delete NAMES.c[id]; else NAMES.c[id] = t;
  nameConf(c);
  storeNames();
  return true;
}
function renameBowl(b, v) {
  const t = cleanNameText(v);
  if (!allBowls().includes(b)) return false;
  if (!t || t === b) delete NAMES.b[b]; else NAMES.b[b] = t;
  const W = colWorld();
  if (W) (W.weeks || []).forEach(wk => wk.games.forEach(gm => { if (gm.bowl && (gm.b0 || gm.bowl) === b) { gm.b0 = b; gm.bowl = bowlAs(b); } }));
  storeNames();
  return true;
}
// The league's name, its championship game, a conference
function renameLeague(k, v) {
  const t = cleanNameText(v);
  if (!(k in LEAGUE_PARTS)) return false;
  if (!t || t === LEAGUE_PARTS[k]) delete NAMES.l[k]; else NAMES.l[k] = t;
  nameAll();
  storeNames();
  return true;
}
const allBowls = () => CFP_SITES.concat(BOWLS.map(b => `${b} Bowl`).filter(b => !CFP_SITES.includes(b)));
function resetNames() {
  NAMES = newNames();
  storeNames();
  nameAll();
}
// Rivalries (rivals.js says who can be rivals): name one, start one, or end one
function nameRivalry(a, b, v) {
  const t = cleanNameText(v);
  if (!t || a === b) return false;
  NAMES.r = NAMES.r || {};
  NAMES.r[rvKey(a, b)] = t;
  storeNames();
  return true;
}
function endRivalry(a, b) {
  NAMES.r = NAMES.r || {};
  NAMES.r[rvKey(a, b)] = "-";
  storeNames();
  return true;
}
// Conference swaps (rivals.js applies them when a college season starts): add one, or take one back
function addSwap(a, b) {
  if (!a || !b || a === b) return false;
  NAMES.x = (NAMES.x || []).concat([[a, b]]).slice(-SWAP_MAX);
  storeNames();
  return true;
}
function undoSwap(i) {
  if (!NAMES.x || !NAMES.x[i]) return false;
  NAMES.x = NAMES.x.filter((_, k) => k !== i);
  storeNames();
  return true;
}

/* ---------- The list ---------- */
// One name to a line:
//   school c12: Lakeshore State / Panthers / LSU / prestige 72 / color Navy  (anything after the mascot is optional)
//   conference k3: Heartland Conference
//   bowl Lone Pine Bowl: Granite Bowl
//   league bowl: Championship Sunday
//   rivalry c0 c13: The Copper Kettle   (or "none" to end one)
//   swap c3 c140
function namesText() {
  const out = [];
  for (const id in NAMES.s) {
    const x = NAMES.s[id];
    out.push(`school ${id}: ${x.t || ""} / ${x.m || ""}${x.a ? ` / ${x.a}` : ""}${x.p != null ? ` / prestige ${x.p}` : ""}${x.k ? ` / color ${x.k}` : ""}${x.v === 1 ? " / academy" : x.v === 0 ? " / not academy" : ""}`);
  }
  for (const id in NAMES.c) out.push(`conference ${id}: ${NAMES.c[id]}`);
  for (const b in NAMES.b) out.push(`bowl ${b}: ${NAMES.b[b]}`);
  for (const k in NAMES.l) out.push(`league ${k}: ${NAMES.l[k]}`);
  for (const k in NAMES.r || {}) { const [a, b] = k.split("|"); out.push(`rivalry ${a} ${b}: ${NAMES.r[k] === "-" ? "none" : NAMES.r[k]}`); }
  (NAMES.x || []).forEach(([a, b]) => out.push(`swap ${a} ${b}`));
  return out.join("\n");
}
// A line as a person or a chatbot might write it: list markers, bold and code marks, and a note after
// " #" come off
function cleanNamesLine(raw) {
  let t = String(raw || "").replace(/ /g, " ").trim();
  if (!t || t.startsWith("#") || t.startsWith("```")) return "";
  t = t.replace(/^(?:[-*•]|\d+[.)])\s+/, "").replace(/[`*]/g, "").replace(/\s+#.*$/, "").trim();
  return t.startsWith("#") ? "" : t;
}
// Loads a list (adding to the names you have). Returns how many lines it read.
const loadNamesText = text => namesLoad(text).n;
// Loads a list or a filled-in template: { n: lines read, bad: [{ line, text, why }] }. Anything equal
// to what the world already has is left as it is, so loading a template back changes only what was
// changed in it. With a career under way, every id is checked against its world.
function namesLoad(text) {
  const n = normNames(NAMES), bad = [], worlds = [SEASON, OTHER, THIRD].filter(w => w && w.schools), check = worlds.length > 0, force = [];
  let k = 0;
  const say = (i, raw, why) => bad.push({ line: i + 1, text: String(raw).trim().slice(0, 70), why });
  const confOf = id => { for (const W of worlds) { const c = (W.confs || []).find(x => x.id === id); if (c) return c; } return null; };
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const line = cleanNamesLine(raw);
    if (!line) return;
    let m = line.match(/^school\s+([A-Za-z0-9]+)\s*:\s*(.*)$/i);
    if (m) {
      const id = m[1], hit = findNamed(id), s = hit && hit[1];
      if (check && !s) { say(i, raw, `there's no school ${id} in this world`); return; }
      const parts = m[2].split("/").map(x => x.trim()), t = cleanNameText(parts[0]), ms = cleanNameText(parts[1]), cur = Object.assign({}, n.s[id]);
      let a = "", p = null, col = null, v = null;
      parts.slice(2).forEach(x => {
        let q;
        if (/^(?:service\s+)?academy$/i.test(x)) v = 1;
        else if (/^not\s+(?:a\s+)?(?:service\s+)?academy$/i.test(x)) v = 0;
        else if ((q = x.match(/^prestige\s*[:=]?\s*(.*)$/i))) { p = cleanPrestige(q[1]); if (p == null) say(i, raw, "prestige must be a whole number from 1 to 99"); }
        else if ((q = x.match(/^colou?rs?\s*[:=]?\s*(.+)$/i))) { col = colorByName(q[1]); if (!col) say(i, raw, `${q[1].trim()} isn't one of the game's colors: ${SCHOOL_COLORS.map(c => c[1]).join(", ")}`); }
        else if (x && !a) a = cleanAbbr(x);
      });
      if (!t && !ms && !a && p == null && !col && v == null) { say(i, raw, "it has no name, mascot or anything else to change"); return; }
      const own = (k1, k0) => (s ? (s[k0] != null ? s[k0] : s[k1]) : null);
      if (t) { if (s && t === own("town", "town0")) delete cur.t; else if (!s || t !== s.town) cur.t = t; }
      if (ms) { if (s && ms === own("mascot", "mascot0")) delete cur.m; else if (!s || ms !== s.mascot) cur.m = ms; }
      if (a) { if (s && t && t !== s.town && a === s.abbr) delete cur.a; else if (!s || a !== s.abbr) cur.a = a; }
      if (p != null && (!s || p !== Math.round(s.trad))) { cur.p = p; force.push(id); }
      if (col && (!s || col[1] !== s.colorName)) cur.k = col[1];
      if (v != null) cur.v = v;
      if (Object.keys(cur).length) n.s[id] = cur; else delete n.s[id];
      k++; return;
    }
    m = line.match(/^(conference|division)\s+([A-Za-z0-9]+)\s*:\s*(.+)$/i);
    if (m) {
      const id = m[2], t = cleanNameText(m[3]), c = confOf(id);
      if (check && !c) { say(i, raw, `there's no ${m[1].toLowerCase()} ${id} in this world`); return; }
      if (c && t === (c.name0 != null ? c.name0 : c.name) && !(c.cls === "PRO" && c.cf)) delete n.c[id];
      else if (!c || t !== c.name) n.c[id] = t;
      k++; return;
    }
    m = line.match(/^league\s+(league|bowl|A|P)\s*:\s*(.+)$/);
    if (m) { const t = cleanNameText(m[2]); if (t === LEAGUE_PARTS[m[1]]) delete n.l[m[1]]; else if (t) n.l[m[1]] = t; k++; return; }
    m = line.match(/^rivalry\s+([A-Za-z0-9]+)\s*(?:vs\.?|and|&|,)?\s+([A-Za-z0-9]+)\s*:\s*(.+)$/i);
    if (m) {
      const [, a, b] = m, nm = cleanNameText(m[3]), end = /^(none|no|no rivalry|end|ended|-)$/i.test(nm);
      const why = rvCheckPair(a, b);
      if (why) { say(i, raw, why); return; }
      const key = rvKey(a, b), now = rvNow(a, b);
      if (end) { n.r[key] = "-"; k++; return; }
      // (a rivalry the world already has, under the same name, stays as it is)
      if (now && now.nm === nm) { k++; return; }
      const many = id => Object.keys(n.r).filter(x => x !== key && n.r[x] !== "-" && x.split("|").includes(id)).length;
      if (many(a) >= RV_MAX || many(b) >= RV_MAX) { say(i, raw, `a school can have at most ${RV_MAX} rivals`); return; }
      n.r[key] = nm;
      k++; return;
    }
    m = line.match(/^swap\s+([A-Za-z0-9]+)\s*(?:with|and|&|,)?\s+([A-Za-z0-9]+)\s*$/i);
    if (m) {
      const [, a, b] = m, C = colWorld();
      if (a === b || !/^c\d+$/.test(a) || !/^c\d+$/.test(b) || (C && (!C.schools[a] || !C.schools[b]))) { say(i, raw, "only two different college programs can swap places"); return; }
      n.x.push([a, b]); k++; return;
    }
    m = line.match(/^bowl\s+(.+?)\s*:\s*(.+?)\s*$/i);
    if (m) {
      if (!allBowls().includes(m[1])) { say(i, raw, `there's no bowl called ${m[1]}`); return; }
      const t = cleanNameText(m[2]);
      if (t === m[1]) delete n.b[m[1]]; else if (t) n.b[m[1]] = t;
      k++; return;
    }
    say(i, raw, "it isn't in a form the game reads");
  });
  if (k) {
    force.forEach(id => { const hit = findNamed(id); if (hit) delete hit[1].pEd; });
    NAMES = normNames(n); storeNames(); nameAll();
    if (force.length) refreshExpect();
  }
  return { n: k, bad };
}
const namesCount = () => namesCountOf(NAMES);

/* ---------- The fill-in template ---------- */
// Every slot in the world, by part ("all", "col", "hs", "pro" or "riv"), with notes that say what each
// block is, ready to fill in and load back. It needs a career, whose worlds it reads.
const TEMPLATE_HELP = [
  "# Lines starting with # are notes: the game skips them, and blank lines too.",
  "# Keep each line's id (the part before the colon) and change what comes after it. Leave out any line",
  "# you don't want to change: loading changes only what's different.",
  "#",
  "# school ID: Name / Mascot / ABBR / prestige 1-99 / color Name",
  "#   Name and Mascot: up to 40 characters each (a pro team's city and nickname).",
  "#   ABBR: the scoreboard abbreviation, up to 5 capital letters or numbers. Drop it to have one made from the name.",
  "#   Prestige: how proud the program is. About 90 for the best, 50 for an average one, 20 for one that rarely wins.",
  "#     It sets talent, boosters and facilities for a new career, and moves them in one under way.",
  "#   Color: one of Crimson, Navy, Orange, Purple, Teal, Gold, Green, Black, Maroon, Royal blue, Scarlet,",
  "#     Columbia blue, Brown, Forest green, Cardinal, Steel gray.",
  "#   Add / academy to make a college a service academy (no transfers in; only freshmen and sophomores can",
  "#     transfer out), or / not academy to say it isn't. Army, Navy, Air Force, Coast Guard and Merchant Marine are by their names.",
  "# conference ID: Name (a college conference)    division ID: Name (a pro division)",
  "# bowl Its own name: Your name for it    league league, bowl, A or P: the pro league, its championship and its conferences",
  "# rivalry ID ID: The game's name (or none, to end a rivalry). A school can have two rivals.",
  "# swap ID ID: two college programs trade places (conference and level) when the next season starts.",
  "#"
];
const TEMPLATE_LEVEL = { P4: "Power", G5: "FBS", FCS: "FCS", D2: "Division II", D3: "Division III" };
function namesTemplate(part) {
  part = ["all", "col", "hs", "pro", "riv"].includes(part) ? part : "all";
  const H = hsWorld(), C = colWorld(), P = proWorld(), W = typeof curWorld === "function" ? curWorld() : null, out = [];
  if (!H && !C && !P) return "";
  out.push(`# Friday to Sunday names template${W ? `: ${W.name}` : ""}${part === "all" ? "" : part === "col" ? ", college" : part === "hs" ? ", high school" : part === "pro" ? ", pros" : ", rivalries"}`);
  out.push(...TEMPLATE_HELP);
  const sLine = s => `school ${s.id}: ${s.town} / ${s.mascot} / ${s.abbr} / prestige ${Math.round(s.trad == null ? 50 : s.trad)} / color ${s.colorName}${isAcademy(s) ? " / academy" : ""}`;
  if ((part === "all" || part === "col") && C) {
    out.push("# ========== College ==========", "# Each conference's line names it, and its programs follow. Programs with no conference are independents.");
    COL_ORDER.forEach(cls => {
      const confs = C.confs.filter(c => c.cls === cls), ind = Object.values(C.schools).filter(s => s.cls === cls && !s.conf);
      out.push(`# ----- ${levelName(cls)}: ${plural(confs.reduce((t, c) => t + c.ids.length, 0) + ind.length, "program")} -----`);
      confs.forEach((c, k) => {
        out.push(`# ${TEMPLATE_LEVEL[cls]} conference ${k + 1}: ${c.name} (${c.id}), ${plural(c.ids.length, "program")}`, `conference ${c.id}: ${c.name}`);
        c.ids.forEach(id => out.push(sLine(C.schools[id])));
      });
      if (ind.length) { out.push(`# Independents: ${plural(ind.length, "program")}`); ind.forEach(s => out.push(sLine(s))); }
    });
    out.push("# ----- Bowls. The first six host the playoff games. -----");
    allBowls().forEach(b => out.push(`bowl ${b}: ${bowlAs(b)}`));
    if ((NAMES.x || []).length) { out.push("# Swaps in this world, in order (notes only: a swap line swaps them again):"); NAMES.x.forEach(([a, b]) => out.push(`#   swap ${a} ${b}`)); }
  }
  if ((part === "all" || part === "hs") && H) {
    out.push("# ========== High school ==========", "# Six classes, 1A (the smallest) to 6A, each with 8 districts of 8 schools. Districts 1 to 4 play each other in", "# the non-district weeks, as do districts 5 to 8.");
    CLASSES.forEach(cls => {
      out.push(`# ----- Class ${cls} -----`);
      classDistricts(cls).forEach(d => { out.push(`# Class ${cls}, District ${d.n}`); d.ids.forEach(id => { if (H.schools[id]) out.push(sLine(H.schools[id])); }); });
    });
  }
  if ((part === "all" || part === "pro") && P) {
    out.push("# ========== Pros ==========", "# A pro team's Name is its city and its Mascot its nickname.");
    Object.keys(LEAGUE_PARTS).forEach(k => out.push(`league ${k}: ${leagueName(k)}`));
    P.confs.forEach(d => { out.push(`# ${d.name} (${d.id}), ${plural(d.ids.length, "team")}`, `division ${d.id}: ${d.name}`); d.ids.forEach(id => out.push(sLine(P.schools[id]))); });
  }
  if ((part === "all" || part === "riv")) {
    out.push("# ========== Rivalries ==========", "# rivalry ID ID: The game's name. High school rivals must be in one class: in one district, in districts 1 to 4,", "# or in districts 5 to 8. Pro rivals must share a division. Write none after the colon to end a rivalry.");
    [["col", C, "College"], ["hs", H, "High school"], ["pro", P, "Pros"]].forEach(([lv, Wd, nm]) => {
      if (!Wd) return;
      out.push(`# ----- ${nm} -----`);
      rvList(lv, Wd.world).pairs.forEach(r => out.push(`rivalry ${r.a} ${r.b}: ${r.nm}  # ${schoolName(Wd.schools[r.a])} and ${schoolName(Wd.schools[r.b])}`));
    });
  }
  return out.join("\n");
}
