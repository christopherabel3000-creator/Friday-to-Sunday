// Friday to Sunday: God mode's screens (god.js). The switch on the main menu, the tools screen (any team
// in the world, this week's other games, a forced trade), God mode's panel on the week ahead, and its
// boxes on the player, roster and coach screens. A box takes effect when you leave it or press Return
// (a change event), so nothing moves while you type.
"use strict";

let godQ = "";
const godReady = () => !!(SEASON && SEASON.schools);
// A number box: the label, then the box. key goes to godTyped.
const godBox = (id, label, v, key) => `<div class="form"><label for="${id}">${esc(label)}</label><input type="number" inputmode="numeric" min="1" max="99" step="1" id="${id}" data-god="${key}" value="${v == null ? "" : Math.round(v)}" autocomplete="off"></div>`;

/* ---------- The switch ---------- */
function godMenuPanel() {
  if (!CAREER) return "";
  return `<section class="panel god">
      <span class="eyebrow">God mode</span>
      <p class="muted">An extra for this career, off unless you turn it on: set any player's ratings, a team's prestige, any coach's ratings and skills, how games end, and pro trades.</p>
      <div class="choices"><button class="btn ghost" data-a="godmode" aria-pressed="${godOn()}">God mode</button>${godOn() && godReady() ? `<button class="btn ghost" data-a="god">God mode tools</button>` : ""}</div>
    </section>`;
}

/* ---------- The week ahead ---------- */
// On the season screens: your game, this week's other games, a trade in the pros, and the tools
function godWeekPanel() {
  if (!godOn() || !SEASON || !SEASON.myId || liveSeasonGame()) return "";
  const gm = inCamp() || SEASON.phase === "offseason" ? null : myGameIn(SEASON.week), others = godWeekGames(), set = others.filter(([, x]) => x.force).length;
  const label = v => confirming === `godsim${v}` ? "Tap again to leave the exhibition" : v === "win" ? "Sim a win" : "Sim a loss";
  const mine = gm && !played(gm) ? `<div class="choices"><button class="btn ghost" data-a="godsim" data-v="win">${label("win")}</button><button class="btn ghost" data-a="godsim" data-v="loss">${label("loss")}</button></div>` : "";
  const btns = [others.length ? `<button class="btn ghost" data-a="godres">${esc(`This week's other games${set ? `, ${set} set` : ""}`)}</button>` : "",
    inPros() ? `<button class="btn ghost" data-a="godtrade">Force a trade</button>` : "", `<button class="btn ghost" data-a="god">God mode tools</button>`].filter(Boolean);
  return `<section class="panel god"><h3>God mode</h3>${mine}<div class="choices">${btns.join("")}</div></section>`;
}

/* ---------- Picking a group: a class or college level, then a district or conference ---------- */
const GOD_TOP_NAMES = { P4: "Power", G5: "Rest of FBS", FCS: "FCS", D2: "Division II", D3: "Division III", A: "Atlantic", P: "Pacific" };
const godTopName = t => GOD_TOP_NAMES[t] || `Class ${t}`;
// groups: [{ k, top, name, n }]. The tops become a segment, and the groups under the one picked a list.
// Returns [html, the group picked].
function godPick(groups, cur, a, label) {
  const g = groups.find(x => x.k === cur) || groups[0];
  if (!g) return ["", null];
  const tops = [...new Set(groups.map(x => x.top))].filter(Boolean), seg = tops.length > 1 ? `<div class="seg wrap" role="group" aria-label="${esc(label)}">${tops.map(t => `<button data-a="${a}top" data-v="${t}" aria-pressed="${t === g.top}">${esc(godTopName(t))}</button>`).join("")}</div>` : "";
  const list = groups.filter(x => x.top === g.top);
  return [`${seg}<ul class="roster">${list.map(x => `<li><button class="rowbtn" data-a="${a}" data-v="${x.k}" aria-pressed="${x === g}">${esc(`${x.name}${x.n != null ? `, ${plural(x.n, "game")}` : ""}`)}</button></li>`).join("")}</ul>`, g];
}
// The world's teams in groups: a high school's class and district, a college's level and conference
// (or the independents), a pro team's division
function godTeamGroups() {
  const W = SEASON, out = [];
  if (W.lvl === "col") {
    (W.confs || []).forEach(c => out.push({ k: c.id, top: c.cls, name: c.name, ids: c.ids.slice() }));
    COL_ORDER.forEach(cls => { const ids = Object.keys(W.schools).filter(id => !W.schools[id].conf && W.schools[id].cls === cls); if (ids.length) out.push({ k: `ind:${cls}`, top: cls, name: "Independents", ids }); });
    return out;
  }
  if (W.lvl === "pro") return W.confs.map(c => ({ k: c.id, top: c.cf, name: c.name, ids: c.ids.slice() }));
  CLASSES.forEach(cls => { for (let d = 1; d <= DISTRICTS; d++) { const ids = Object.keys(W.schools).filter(id => W.schools[id].cls === cls && W.schools[id].district === d); if (ids.length) out.push({ k: `${cls}:${d}`, top: cls, name: `District ${d}`, ids }); } });
  return out;
}
const godTeamKey = id => { const s = SEASON.schools[id]; return SEASON.lvl === "col" || SEASON.lvl === "pro" ? (s.conf || `ind:${s.cls}`) : `${s.cls}:${s.district}`; };
const godTeamRow = (s, where) => `<li><button class="rowbtn" data-a="godteam" data-v="${s.id}">${esc(`${schoolName(s)}${where ? `, ${namePlace(SEASON, s)}` : ""}. Prestige ${Math.round(s.trad == null ? 50 : s.trad)}. Coach ${coachName(s.coach)}${s.id === SEASON.myId ? " (you)" : ""}.`)}</button></li>`;

/* ---------- The tools ---------- */
function vGod() {
  const back = `<button class="btn ghost" data-a="back">Back</button>`;
  if (!godOn() || !godReady()) return `<div class="masthead"><h2 data-focus tabindex="-1">God mode is off</h2></div>${back}`;
  const W = SEASON, q = cleanNameText(godQ).toLowerCase(), hits = [];
  if (q.length >= 2) for (const id in W.schools) { const s = W.schools[id]; if (`${schoolName(s)} ${s.town0 || ""}`.toLowerCase().includes(q) && hits.length < 25) hits.push(s); }
  const groups = godTeamGroups(), [pick, g] = godPick(groups, APP.godGrp || (W.myId ? godTeamKey(W.myId) : ""), "godgrp", W.lvl === "col" ? "Level" : W.lvl === "pro" ? "Conference" : "Class");
  const others = godWeekGames(), set = others.filter(([, x]) => x.force).length, gm = W.myId && !inCamp() ? myGameIn(W.week) : null;
  return `
    <div class="masthead">
      <p class="eyebrow">God mode · On for this career</p>
      <h2 data-focus tabindex="-1">God mode tools</h2>
      <p class="muted">Open any team to set its prestige and its coach's ratings, then any player's ratings. Your own coach's are on your coach's screen.</p>
    </div>
    <div class="choices god"><button class="btn ghost" data-a="godmode" aria-pressed="true">God mode</button><button class="btn ghost" data-a="coach">Your coach</button></div>
    <section class="panel god"><h3>Teams</h3>
      ${pick}
      ${g ? `<p class="sechead" role="heading" aria-level="4" id="godghead" tabindex="-1">${esc(`${W.lvl === "col" ? `${godTopName(g.top)}: ` : W.lvl === "pro" ? "" : `Class ${g.top}, `}${g.name}`)}</p><ul class="roster">${g.ids.map(id => godTeamRow(W.schools[id])).join("")}</ul>` : ""}
      <div class="form"><label for="godq">Search for a team</label><input type="search" id="godq" data-in="godq" data-enter="godgo" value="${esc(godQ)}" maxlength="${NAME_LEN}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="btn ghost" data-a="godgo">Search</button>
      ${q.length >= 2 ? `<p class="sechead" role="heading" aria-level="4" id="godfound" tabindex="-1">${hits.length ? plural(hits.length, "match", "matches") : "Nothing matches"}</p><ul class="roster">${hits.map(s => godTeamRow(s, true)).join("")}</ul>` : ""}
    </section>
    ${others.length || (gm && !played(gm) && !liveSeasonGame()) || inPros() ? `<section class="panel god"><h3>${esc(W.phase === "offseason" ? "The offseason" : weekName(W.week))}</h3>
      ${gm && !played(gm) && !liveSeasonGame() ? `<div class="choices"><button class="btn ghost" data-a="godsim" data-v="win">${confirming === "godsimwin" ? "Tap again to leave the exhibition" : "Sim a win"}</button><button class="btn ghost" data-a="godsim" data-v="loss">${confirming === "godsimloss" ? "Tap again to leave the exhibition" : "Sim a loss"}</button></div>` : ""}
      <div class="choices">${others.length ? `<button class="btn ghost" data-a="godres">${esc(`This week's other games${set ? `, ${set} set` : ""}`)}</button>` : ""}${inPros() ? `<button class="btn ghost" data-a="godtrade">Force a trade</button>` : ""}</div>
    </section>` : ""}
    ${back}`;
}

/* ---------- This week's other games ---------- */
// The week's games still to play, other than yours, in groups: a high school district (or the
// playoffs), a college conference (or a level's bowls and playoffs), or the whole pro week.
// [{ k, top, name, idx: [indexes in the week's list] }]
function godResGroups() {
  const W = SEASON, out = [], add = (k, top, name, i) => { let g = out.find(x => x.k === k); if (!g) out.push(g = { k, top, name, idx: [] }); if (!g.idx.includes(i)) g.idx.push(i); };
  godWeekGames().forEach(([i, gm]) => {
    if (inPros()) return add("all", "", "This week's games", i);
    if (W.lvl === "col") return [gm.h, gm.a].forEach(id => { const s = W.schools[id]; if (gm.post || gm.bowl) add(`post:${s.cls}`, s.cls, "Bowls and playoffs", i); else add(s.conf || `ind:${s.cls}`, s.cls, s.conf ? confName(id) : "Independents", i); });
    if (W.week > REGULAR_WEEKS) return add("po", "", "The playoffs", i);
    [gm.h, gm.a].forEach(id => add(`d${W.schools[id].district}`, "", `District ${W.schools[id].district}`, i));
  });
  // Your own group first, then the rest in order
  const mine = W.myId ? (W.lvl === "col" ? W.schools[W.myId].conf : `d${W.schools[W.myId].district}`) : "";
  const order = g => inPros() || W.lvl !== "col" ? +String(g.k).replace(/\D/g, "") || 0 : COL_ORDER.indexOf(g.top) * 1000 + (W.confs || []).findIndex(c => c.id === g.k);
  return out.sort((a, b) => (b.k === mine) - (a.k === mine) || order(a) - order(b)).map(g => Object.assign(g, { n: g.idx.length }));
}
function vGodRes() {
  const W = SEASON, back = `<button class="btn ghost" data-a="back">Back</button>`;
  if (!godOn() || !godReady()) return `<div class="masthead"><h2 data-focus tabindex="-1">God mode is off</h2></div>${back}`;
  const groups = godResGroups(), [pick, g] = godPick(groups, APP.godResGrp, "godrgrp", "Level"), list = weekGames(W.week);
  const row = i => {
    const gm = list[i], f = gm.force || "", opt = (v, t) => `<button data-a="godf" data-t="${i}" data-v="${v}" aria-pressed="${f === v}">${esc(t)}</button>`;
    return `<li class="godgame"><p id="gg${i}">${esc(`${matchupText(gm)}${W.lvl === "col" && postName(gm) ? `, ${postName(gm)}` : ""}`)}</p><div class="seg wrap" role="group" aria-labelledby="gg${i}">${opt("", "Let it play")}${opt("a", `${nameOf(gm.a)} win`)}${opt("h", `${nameOf(gm.h)} win`)}</div></li>`;
  };
  return `
    <div class="masthead">
      <p class="eyebrow">God mode · ${esc(weekName(W.week))}</p>
      <h2 data-focus tabindex="-1">This week's other games</h2>
      <p class="muted">${groups.length ? "Pick who wins before the games are played, or let them play." : "Every other game this week has been played."}</p>
    </div>
    ${groups.length > 1 ? `<section class="panel god">${pick}</section>` : ""}
    ${g ? `<section class="panel god"><h3 id="grhead" tabindex="-1">${esc(`${W.lvl === "col" && g.top ? `${godTopName(g.top)}: ` : ""}${g.name}`)}</h3><ul class="hlist godgames">${g.idx.map(row).join("")}</ul></section>` : ""}
    ${back}`;
}

/* ---------- The player, roster and coach screens ---------- */
// Every rating as a box, then potential, work ethic, stamina and health
function godPlayerPanel(p) {
  const box = (k, nm, v) => godBox(`gp-${k}`, nm, v, `p|${k}`);
  return `<section class="panel god">
      <h3>Ratings</h3>
      <p class="muted">God mode: type a number from 1 to 99.</p>
      ${ATTR_GROUPS.map(([g, list]) => `<p class="sechead" role="heading" aria-level="4">${g}</p><div class="godgrid">${list.map(a => box(a, ATTR_NAMES[a], p.r[a])).join("")}</div>`).join("")}
      <p class="sechead" role="heading" aria-level="4">Potential and more</p><div class="godgrid">${GOD_TRAITS.map(([k, nm]) => box(k, nm, p[k])).join("")}</div>
    </section>`;
}
// A team's prestige, and its coach's ratings (or the way to yours)
function godTeamPanel(id) {
  const s = SEASON.schools[id], c = s.coach, rate = k => c[k] != null ? c[k] : k === "pbd" ? coachPbd(c) : k === "rct" ? coachRct(c) : null;
  return `<section class="panel god"><h3>God mode</h3>
      <div class="godgrid">${godBox("gt-trad", "Prestige", s.trad == null ? 50 : s.trad, "t|trad")}</div>
      ${isYou(c) ? `<p>Your own ratings and skills are on your coach's screen.</p><button class="btn ghost" data-a="coach">Your coach</button>`
        : `<p class="sechead" role="heading" aria-level="4">${esc(`Coach ${coachName(c)}`)}</p><div class="godgrid">${COACH_RATINGS.filter(([k]) => k !== "med").map(([k, nm]) => godBox(`gt-${k}`, nm, rate(k), `t|c|${k}`)).join("")}</div>`}
    </section>`;
}
// Your coach's ratings, set outright, and every perk for nothing
function godCoachPanel() {
  const c = CAREER.coach;
  return `<section class="panel god"><h3>God mode</h3>
      <div class="godgrid">${COACH_RATINGS.map(([k, nm]) => godBox(`gc-${k}`, nm, c[k], `c|${k}`)).join("")}</div>
      <p class="sechead" role="heading" aria-level="4">Skills</p>
      <div class="choices">${PERK_IDS.map(k => `<button class="btn ghost slim" data-a="godperk" data-v="${k}" aria-pressed="${coachHas(c, k)}">${esc(PERKS[k].name)}</button>`).join("")}</div>
    </section>`;
}

/* ---------- Boxes and buttons ---------- */
// A God mode box left with a new number (the change event: ui.js). Says what changed, without
// redrawing the screen.
function godTyped(key, v) {
  if (!godOn() || simJob) return;
  const [kind, a, b] = String(key).split("|");
  let say = "";
  if (godNum(v) == null) {
    // (the box goes back to the number it had)
    const el = typeof document !== "undefined" && [...document.querySelectorAll("[data-god]")].find(x => x.dataset.god === key), cur = godCurrent(key);
    if (el && cur != null) el.value = Math.round(cur);
    say = "That takes a number from 1 to 99.";
  } else if (kind === "p") {
    const p = godSetPlayer(a, v), nm = godTrait(a) ? GOD_TRAITS.find(([x]) => x === a)[1] : ATTR_NAMES[a];
    say = p ? `${nm} ${godNum(v)}. ${capFirst(posName(p.pos))} ${ovr(p, p.pos)} overall.` : "";
  } else if (kind === "t" && a === "trad") say = godSetTeam("trad", null, v) ? `Prestige ${godNum(v)}: ${tradWord(godNum(v))}.` : "";
  else if (kind === "t" && a === "c") say = godSetTeam("coach", b, v) ? `${(COACH_RATINGS.find(([x]) => x === b) || [])[1]} ${godNum(v)}.` : "";
  else if (kind === "c") say = godSetCoach(a, v) ? `${(COACH_RATINGS.find(([x]) => x === a) || [])[1]} ${godNum(v)}.` : "";
  if (say) { announce(say); save(); }
}
// The number a God mode box stands for now, or null
function godCurrent(key) {
  const [kind, a, b] = String(key).split("|"), s = godSchool();
  if (kind === "p") { const p = s && playerById(depthTeam(APP.view.team), APP.view.player); return p ? godGet(p, a) : null; }
  if (kind === "t") return !s ? null : a === "trad" ? (s.trad == null ? 50 : s.trad) : s.coach && s.coach[b] != null ? s.coach[b] : null;
  if (kind === "c") return CAREER && CAREER.coach ? CAREER.coach[a] : null;
  return null;
}
function godTypedText(k, v) {
  if (k === "godq") { godQ = String(v); return true; }
  return false;
}
function godAct(a, ds) {
  switch (a) {
    case "godmode": {
      if (!CAREER) return true;
      setGodMode(!godOn());
      announce(godOn() ? "God mode on." : "God mode off.");
      if (!godOn() && ["god", "godres"].includes(APP.screen)) { APP.screen = "home"; scrollTop(); }
      return true;
    }
  }
  if (!a.startsWith("god")) return false;
  if (!godOn() || !godReady()) return true;
  const W = SEASON;
  switch (a) {
    case "god": if (APP.screen !== "god") APP.godBack = APP.screen; APP.screen = "god"; scrollTop(); return true;
    case "godgrp": APP.godGrp = ds.v; focusNext = { id: "godghead" }; return true;
    case "godgrptop": { const g = godTeamGroups().find(x => x.top === ds.v); if (g) { APP.godGrp = g.k; focusNext = { id: "godghead" }; } return true; }
    case "godgo": focusNext = { id: "godfound" }; return true;
    case "godteam": if (W.schools[ds.v]) { seasonRoster(ds.v); scrollTop(); } return true;
    case "godres": if (APP.screen !== "godres") APP.godResBack = APP.screen; APP.screen = "godres"; scrollTop(); return true;
    case "godrgrp": APP.godResGrp = ds.v; focusNext = { id: "grhead" }; return true;
    case "godrgrptop": { const g = godResGroups().find(x => x.top === ds.v); if (g) { APP.godResGrp = g.k; focusNext = { id: "grhead" }; } return true; }
    case "godf": {
      const gm = godSetForce(ds.t, ds.v || "");
      if (gm) announce(gm.force ? `${nameOf(gm.force === "h" ? gm.h : gm.a)} win.` : "Let it play.");
      return true;
    }
    case "godsim": {
      if (!W.myId || !["win", "loss"].includes(ds.v)) return true;
      if (isMyGame() && S.phase !== "final") { APP.screen = "game"; scrollTop(); return true; }
      if (liveExhibition()) { if (!confirmed(`godsim${ds.v}`)) return true; S = null; }
      if (godSim(ds.v)) { const n = finishWeek(); if (n) { APP.weekView = n; APP.weekFrom = "season"; APP.screen = "week"; } }
      scrollTop(); return true;
    }
    case "godperk": { const say = godPerk(ds.v); if (say) announce(say); return true; }
    case "godtrade": {
      if (!inPros() || !W.myId || !CAREER.job || CAREER.job.lvl !== "pro") return true;
      if (APP.screen !== "trade") APP.trBack = APP.screen;
      APP.screen = "trade"; scrollTop(); return true;
    }
    case "godtrfrom": {
      APP.trFrom = ds.v && W.schools[ds.v] && ds.v !== W.myId ? ds.v : null;
      APP.trade = null;
      announce(APP.trFrom ? `Trading for the ${schoolName(W.schools[APP.trFrom])}. Pick the other team.` : "Trading for your team.");
      return true;
    }
    case "godforce": { const say = godTrade(); if (say) { announce(say); scrollTop(); } return true; }
  }
  return false;
}
