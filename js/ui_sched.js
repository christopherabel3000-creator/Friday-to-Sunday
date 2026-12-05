// Friday to Sunday: next season's schedule, for a college head coach (Milestone 10). Pick your
// non-conference opponents for the weeks before your conference play; your athletic director fills the
// rest. The rules are in rivals.js.
"use strict";

const ncOpen = () => !!(SEASON && SEASON.lvl === "col" && SEASON.phase === "offseason" && iRun() && marketClosed() && !leavingSchool());
// "home against Lakeshore State Panthers (FBS, Heartland Conference)"
function ncWho(N, o, home) {
  const s = SEASON.schools[o], c = SEASON.confs.find(x => x.id === N.T.conf[o]);
  return `${home ? "home against" : "at"} the ${schoolName(s)} (${levelName(N.T.cls[o])}, ${c ? c.name : "independent"})`;
}
function vNcSched() {
  if (!ncOpen()) return `<div class="masthead"><h2 data-focus tabindex="-1">Next season's schedule</h2><p class="muted">It opens in the college offseason, once the job market has closed, for a head coach who's staying.</p></div><button class="btn ghost" data-a="back">Back</button>`;
  const me = SEASON.myId, s = mySchool(), N = ncNext(), plan = ncPlan(), weeks = ncWeeks(N, me), lk = N.lock[me], first = ncFirst(N, me), V = APP.nc || {};
  const conf = SEASON.confs.find(c => c.id === N.T.conf[me]);
  const intro = conf ? `Next season the ${conf.name} plays its games from week ${first}. Weeks 1 to ${first - 1} are non-conference weeks.` : "As an independent, every week is a non-conference week.";
  const row = w => {
    const p = plan.g[w];
    if (p && SEASON.schools[p[0]]) return `<li><p>${esc(`Week ${w}: ${ncWho(N, p[0], p[1])}.`)}</p><div class="choices"><button class="btn ghost slim" data-a="ncweek" data-v="${w}">Change week ${w}</button><button class="btn ghost slim" data-a="ncclear" data-v="${w}">Clear week ${w}</button></div></li>`;
    return `<li><p>${esc(`Week ${w}: open. Your athletic director fills it.`)}</p><button class="btn ghost slim" data-a="ncweek" data-v="${w}">Choose an opponent for week ${w}</button></li>`;
  };
  let pick = "";
  if (V.w && weeks.includes(V.w)) {
    const lvls = NC_LEVELS[N.T.cls[me]] || [], lvl = lvls.includes(V.lvl) ? V.lvl : N.T.cls[me];
    const confs = SEASON.confs.filter(c => c.cls === lvl && c.id !== N.T.conf[me]), cf = V.conf;
    let list = [];
    if (cf) list = Object.keys(SEASON.schools).filter(id => N.T.cls[id] === lvl && (cf === "ind" ? !N.T.conf[id] : N.T.conf[id] === cf));
    const str = id => { const r = SEASON.schools[id].rating; return r ? r.off + r.def : 0; };
    list.sort((a, b) => str(b) - str(a));
    const card = id => {
      const o = SEASON.schools[id], c = ncCheck(N, me, id, V.w, plan), rec = SEASON.results && SEASON.results[id];
      const what = `${schoolName(o)}. ${rec ? `${rec.w}-${rec.l} this season. ` : ""}${talentText(o.rating)} ${capFirst(tradWord(o.trad))}.`;
      if (c.why) return `<li><p>${esc(`${what} ${c.why}`)}</p></li>`;
      const btn = (h, label) => `<button class="btn ghost slim" data-a="ncset" data-v="${id}" data-t="${h ? 1 : 0}">${esc(label)}</button>`;
      return `<li><p>${esc(what)}</p><div class="choices">${c.home !== "away" ? btn(true, `Host the ${o.mascot} in week ${V.w}`) : ""}${c.home !== "home" ? btn(false, `Play at ${o.town} in week ${V.w}`) : ""}</div></li>`;
    };
    pick = `<section class="panel"><h3 id="ncpickhead" tabindex="-1">${esc(`Week ${V.w} opponent`)}</h3>
      <p class="muted">A program a level below comes to you, one at your level plays home or away, and one a level above only hosts. Strength of schedule counts in the top 25.</p>
      <div style="display:grid;gap:6px" role="group" aria-label="Level"><span class="eyebrow" aria-hidden="true">Level</span><div class="seg">${lvls.map(l => `<button data-a="nclvl" data-v="${l}" aria-pressed="${l === lvl}">${l === "P4" ? "Power" : l === "G5" ? "FBS" : l}</button>`).join("")}</div></div>
      <ul class="hlist">${confs.map(c => `<li><button class="rowbtn" data-a="ncconf" data-v="${c.id}" aria-pressed="${cf === c.id}">${esc(c.name)}</button></li>`).join("")}${Object.keys(SEASON.schools).some(id => N.T.cls[id] === lvl && !N.T.conf[id]) ? `<li><button class="rowbtn" data-a="ncconf" data-v="ind" aria-pressed="${cf === "ind"}">Independents</button></li>` : ""}</ul>
      ${cf ? `<p class="sechead" role="heading" aria-level="4" id="ncconfhead" tabindex="-1">${esc(cf === "ind" ? "Independents" : (SEASON.confs.find(c => c.id === cf) || { name: "" }).name)}, strongest first</p><ul class="hlist">${list.map(card).join("")}</ul>` : ""}
      <button class="btn ghost" data-a="ncdone">Done choosing for week ${V.w}</button>
    </section>`;
  }
  return `
    <div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">${esc(`${SEASON.year + 1} schedule · ${nameOf(me)}`)}</p>
      <h2 data-focus tabindex="-1">Next season's non-conference games</h2>
      <p class="muted">${esc(`${intro} Pick an opponent for any open week; anything you leave open, your athletic director fills when the schedule is made.`)}</p>
    </div>
    ${lk ? `<section class="panel"><h3>Your rivalry</h3><p>${esc(`Week ${lk.w}: ${lk.nm}, ${lk.home ? "home against" : "at"} the ${schoolName(SEASON.schools[lk.o])}, every year. ${rvSeriesText(SEASON, me, lk.o)}`)}</p></section>` : ""}
    <section class="panel"><h3>Your open weeks</h3>${weeks.length ? `<ul class="hlist">${weeks.map(row).join("")}</ul>` : "<p>Every week is taken by conference play and your rivalry.</p>"}</section>
    ${pick}
    <button class="btn ghost" data-a="back">Back</button>`;
}
// The schedule panel on the college offseason screen
const ncPanel = () => (ncOpen() ? `<section class="panel"><h3>Next season's schedule</h3><p>${esc(ncSummary())}</p><button class="btn ghost" data-a="ncsched">Pick non-conference opponents</button></section>` : "");
function ncSummary() {
  const N = ncNext(), plan = ncPlan(), weeks = ncWeeks(N, SEASON.myId), set = weeks.filter(w => plan.g[w]).length;
  return `${plural(set, "game")} picked of ${plural(weeks.length, "open week")}. Your athletic director fills the rest.`;
}
function schedAct(a, ds) {
  switch (a) {
    case "ncsched": if (ncOpen()) { APP.ncBack = APP.screen === "ncsched" ? APP.ncBack : APP.screen; APP.nc = {}; APP.screen = "ncsched"; scrollTop(); } return true;
    case "ncweek": if (ncOpen()) { const N = ncNext(); APP.nc = { w: +ds.v, lvl: N.T.cls[SEASON.myId] }; focusNext = { id: "ncpickhead" }; } return true;
    case "nclvl": if (APP.nc && NC_LEVELS[ds.v]) { APP.nc.lvl = ds.v; APP.nc.conf = null; } return true;
    case "ncconf": if (APP.nc) { APP.nc.conf = ds.v; focusNext = { id: "ncconfhead" }; } return true;
    case "ncset": if (ncOpen() && APP.nc && APP.nc.w) { const m = ncPick(APP.nc.w, ds.v, ds.t === "1"); if (m) announce(m); if (SEASON.nc.g[APP.nc.w] && SEASON.nc.g[APP.nc.w][0] === ds.v) { focusNext = { a: "ncweek", v: String(APP.nc.w) }; APP.nc = {}; } } return true;
    case "ncclear": if (ncOpen()) { const m = ncClear(+ds.v); if (m) announce(m); focusNext = { a: "ncweek", v: String(ds.v) }; } return true;
    case "ncdone": { const w = APP.nc && APP.nc.w; APP.nc = {}; if (w) focusNext = { a: "ncweek", v: String(w) }; return true; }
  }
  return false;
}
