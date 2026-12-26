// Friday to Sunday: the history screens (Milestone 10). Champions, awards, any program's page, the
// rivalries and the record books of the programs you've coached. The history itself is in hist.js.
"use strict";

let hiSearch = "";
const HI_TABS = [["champs", "Champions"], ["awards", "Awards"], ["programs", "Programs"], ["rivals", "Rivalries"], ["books", "Record books"]];
const HI_LEVELS = [["hs", "High school"], ["col", "College"], ["pro", "Pros"]];
const hiSeg = (a, opts, cur, label) => `<div style="display:grid;gap:6px" role="group" aria-label="${label}"><span class="eyebrow" aria-hidden="true">${label}</span><div class="seg">${opts.map(([v, nm]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${nm}</button>`).join("")}</div></div>`;
// The worlds to read, by level, and a school's world
const hiWorld = lv => worldOfLvl(lv);
// The programs you've coached, latest first: [id]
function hiMine() {
  const out = [];
  if (SEASON && SEASON.myId && !out.includes(SEASON.myId)) out.push(SEASON.myId);
  if (CAREER) CAREER.seasons.slice().reverse().forEach(x => { if (x.sid && !out.includes(x.sid) && findNamed(x.sid)) out.push(x.sid); });
  return out;
}
// The champions of a level, latest first: [[year, name]] (this season's too, once it's over)
function hiChamps(lv, grp) {
  const W = hiWorld(lv);
  if (!W) return [];
  const out = (W.history || []).filter(x => lv === "hs" ? (x.cls || "1A") === grp : lv === "col" ? x.div === grp : true).map(x => [x.year, x.name]);
  const over = W.phase === "over" || W.phase === "offseason";
  if (over && !out.some(x => x[0] === W.year)) {
    const id = lv === "hs" ? W.champs && W.champs[grp] : lv === "col" ? W.post && W.post[grp] && W.post[grp].champ : W.post && W.post.champ;
    if (id && W.schools[id]) out.push([W.year, schoolName(W.schools[id])]);
  }
  return out.sort((a, b) => b[0] - a[0]);
}
const awardLine = a => `${awardName(a[0])}: ${a[2]}, ${a[4]}.`;
function vHistory() {
  const A = APP.hi = APP.hi || { tab: "champs", lv: SEASON ? worldLvl(SEASON) : "hs" };
  const lv = ["hs", "col", "pro"].includes(A.lv) ? A.lv : "hs", Wd = hiWorld(lv);
  let body = "";
  if (A.tab === "champs") {
    const grp = lv === "hs" ? (CLASSES.includes(A.cls) ? A.cls : "1A") : lv === "col" ? (DIVS[A.dv] ? A.dv : "FBS") : "PRO";
    const list = hiChamps(lv, grp), what = lv === "hs" ? `Class ${grp} state champions` : lv === "col" ? `${DIVS[grp].name} national champions` : `${PRO_BOWL} champions`;
    body = `${hiSeg("hilv", HI_LEVELS, lv, "Level")}
      ${lv === "hs" ? hiSeg("hicls", CLASSES.map(c => [c, c]), grp, "Class") : lv === "col" ? hiSeg("hidv", DIV_IDS.map(d => [d, DIVS[d].name]), grp, "Division") : ""}
      <h3 id="hihead" tabindex="-1">${esc(what)}</h3>
      ${list.length ? `<ul class="hlist">${list.map(([y, n]) => `<li>${esc(`${y}: ${n}`)}</li>`).join("")}</ul>` : `<p>No champions yet: the first season is still being played.</p>`}`;
  } else if (A.tab === "awards") {
    const H = Wd && Wd.hist, years = H ? H.aw.slice().reverse() : [], n = 5 * (A.more || 1);
    body = `${hiSeg("hilv", HI_LEVELS, lv, "Level")}
      <h3 id="hihead" tabindex="-1">${esc(`${HI_LEVELS.find(x => x[0] === lv)[1]} awards`)}</h3>
      <p class="muted">${lv === "pro" ? "The league's Most Valuable Player, Offensive and Defensive Players of the Year, Rookie of the Year and Coach of the Year." : `A Player and a Coach of the Year in every ${lv === "hs" ? "class" : "division"}.`} Players are judged from their ratings and their team's season, coaches from their season against expectations.</p>
      ${years.length ? years.slice(0, n).map(x => `<section class="panel"><h4>${x.y}</h4><ul class="hlist">${x.l.map(a => `<li${a[5] ? ' class="me"' : ""}>${esc(awardLine(a))}${a[5] ? " (yours)" : ""}</li>`).join("")}</ul></section>`).join("")
        + (years.length > n ? `<button class="btn ghost" data-a="himore">Show older awards</button>` : "") : `<p>No awards yet. They're given when a season ends.</p>`}`;
  } else if (A.tab === "programs") {
    const q = cleanNameText(hiSearch).toLowerCase(), hits = [];
    if (q.length >= 2) [SEASON, OTHER, THIRD].forEach(X => { if (X && X.schools) for (const id in X.schools) { const s = X.schools[id]; if (`${schoolName(s)} ${s.town0 || ""}`.toLowerCase().includes(q) && hits.length < 25) hits.push([X, s]); } });
    const mine = hiMine();
    body = `<h3 id="hihead" tabindex="-1">Programs</h3>
      ${mine.length ? `<p class="sechead" role="heading" aria-level="4">Yours</p><ul class="hlist">${mine.map(id => { const h = findNamed(id); return `<li><button class="rowbtn" data-a="program" data-v="${id}">${esc(`${schoolName(h[1])}, ${namePlace(h[0], h[1])}`)}</button></li>`; }).join("")}</ul>` : ""}
      <div class="form"><label for="hisearch">Search for any school or team</label><input type="search" id="hisearch" data-in="hisearch" data-enter="higo" value="${esc(hiSearch)}" maxlength="${NAME_LEN}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="btn ghost" data-a="higo">Search</button>
      ${q.length >= 2 ? `<p class="sechead" role="heading" aria-level="4" id="hifound" tabindex="-1">${hits.length ? plural(hits.length, "match", "matches") : "Nothing matches"}</p><ul class="hlist">${hits.map(([X, s]) => `<li><button class="rowbtn" data-a="program" data-v="${s.id}">${esc(`${schoolName(s)}, ${namePlace(X, s)}`)}</button></li>`).join("")}</ul>` : ""}`;
  } else if (A.tab === "rivals") {
    const mine = hiMine(), line = (X, r, id) => `<li>${esc(`${capFirst(r.nm)}: ${schoolName(X.schools[r.a])} and ${schoolName(X.schools[r.b])}. ${rvSeriesText(X, id || r.a, rvOther(r, id || r.a))}`)}</li>`;
    const yours = [];
    mine.forEach(id => { const h = findNamed(id); if (h) (rvList(worldLvl(h[0]), h[0].world).by[id] || []).forEach(r => { if (!yours.some(y => y[1] === r)) yours.push([h[0], r, id]); }); });
    let list = "";
    if (Wd) {
      const rv = rvList(lv, Wd.world);
      if (lv === "col") {
        const confs = Wd.confs.filter(c => c.cls === (A.clv || "P4")), conf = confs.find(c => c.id === A.conf);
        list = `${hiSeg("hiclv", COL_ORDER.map(c => [c, c === "P4" ? "Power" : c === "G5" ? "FBS" : c]), A.clv || "P4", "College level")}
          <ul class="hlist">${confs.map(c => `<li><button class="rowbtn" data-a="hiconf" data-v="${c.id}" aria-pressed="${conf === c}">${esc(c.name)}</button></li>`).join("")}</ul>
          ${conf ? `<p class="sechead" role="heading" aria-level="4" id="hiconfhead" tabindex="-1">${esc(conf.name)}</p><ul class="hlist">${rv.pairs.filter(r => conf.ids.includes(r.a) || conf.ids.includes(r.b)).map(r => line(Wd, r)).join("")}</ul>` : ""}`;
      } else if (lv === "hs") {
        const cls = CLASSES.includes(A.cls) ? A.cls : "1A", ids = new Set(classDistricts(cls).flatMap(d => d.ids));
        list = `${hiSeg("hicls", CLASSES.map(c => [c, c]), cls, "Class")}<ul class="hlist">${rv.pairs.filter(r => ids.has(r.a)).map(r => line(Wd, r)).join("")}</ul>`;
      } else list = `<ul class="hlist">${rv.pairs.map(r => line(Wd, r)).join("")}</ul>`;
    }
    body = `<h3 id="hihead" tabindex="-1">Rivalries</h3>
      ${yours.length ? `<p class="sechead" role="heading" aria-level="4">Your programs' rivalries</p><ul class="hlist">${yours.map(([X, r, id]) => line(X, r, id)).join("")}</ul>` : ""}
      ${hiSeg("hilv", HI_LEVELS, lv, "Level")}
      ${list}`;
  } else {
    const books = [];
    [SEASON, OTHER, THIRD].forEach(X => { if (X && X.hist) Object.keys(X.hist.rb || {}).forEach(id => { if (X.schools[id]) books.push([X, id]); }); });
    body = `<h3 id="hihead" tabindex="-1">Record books</h3>
      <p class="muted">The programs you've coached keep records from the day you arrived: single games, seasons and careers.</p>
      ${books.length ? `<ul class="hlist">${books.map(([X, id]) => `<li><button class="rowbtn" data-a="rbook" data-v="${id}">${esc(`${schoolName(X.schools[id])} record book`)}</button></li>`).join("")}</ul>` : "<p>None yet. Your first game starts one.</p>"}`;
  }
  return `
    <div class="masthead">
      <p class="eyebrow">${CAREER && CAREER.coach && CAREER.coach.last ? esc(coachFullName(CAREER.coach)) : "Career"}</p>
      <h2 data-focus tabindex="-1">History</h2>
      <p class="muted">Champions, awards, every program's story, its rivalries and your record books, since your first season.</p>
    </div>
    ${hiSeg("hitab", HI_TABS, A.tab, "Show")}
    <section class="panel">${body}</section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- A program's page ---------- */
const yearsText = ys => (ys.length > 6 ? `${ys.length} times, most recently ${andList(ys.slice(-6).map(String))}` : andList(ys.map(String)));
function vProgram() {
  const id = APP.prog, h = id && findNamed(id);
  if (!h) return `<div class="masthead"><h2 data-focus tabindex="-1">That program isn't here</h2></div><button class="btn ghost" data-a="back">Back</button>`;
  const [W, s] = h, lv = worldLvl(W), P = W.hist && W.hist.p[id], rv = rvRivalsOf(W, id), books = W.hist && W.hist.rb && W.hist.rb[id];
  const title = lv === "pro" ? `${PRO_BOWL} titles` : lv === "col" ? "National titles" : "State titles", sub = lv === "pro" ? "Division titles" : lv === "col" ? "Conference titles" : "District titles";
  const aw = W.hist ? W.hist.aw.slice().reverse().flatMap(x => x.l.filter(a => a[1] === id).map(a => `${x.y}: ${awardLine(a)}`)).slice(0, 15) : [];
  const allTime = P ? `${P.w}-${P.l}${P.t ? `-${P.t}` : ""} since ${P.y0 || W.year0}` : "";
  return `
    <div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">${esc(namePlace(W, s))}</p>
      <h2 data-focus tabindex="-1">${esc(schoolName(s))}</h2>
      <p class="muted">${esc(`Prestige ${Math.round(s.trad)}: ${tradWord(s.trad)}. ${s.coach && s.coach.last ? `Coach ${coachLabel(s.coach)}.` : ""}`)}</p>
    </div>
    <section class="panel"><h3>All time</h3>
      ${P ? `<p>${esc(`${allTime}. Postseason: ${P.pw}-${P.pl}.`)}</p>
        <p>${esc(`${title}: ${P.ch.length ? yearsText(P.ch) : "none yet"}.`)}</p>
        <p>${esc(`${sub}: ${P.dt.length ? yearsText(P.dt) : "none yet"}.`)}</p>` : `<p>Its first season in the books comes when this one ends.</p>`}
    </section>
    ${rv.length ? `<section class="panel"><h3>Rivalries</h3><ul class="hlist">${rv.map(r => `<li>${esc(`${capFirst(r.nm)}, with the ${schoolName(W.schools[r.id])}. ${rvSeriesText(W, id, r.id)}`)}</li>`).join("")}</ul></section>` : ""}
    ${P && P.co.length ? `<section class="panel"><h3>Coaches</h3><ul class="hlist">${P.co.slice().reverse().map(c => `<li>${esc(`${c[0]}${c[6] ? " (you)" : ""}, ${c[1] === c[2] ? c[1] : `${c[1]} to ${c[2]}`}: ${c[3]}-${c[4]}${c[5] ? `-${c[5]}` : ""}.`)}</li>`).join("")}</ul></section>` : ""}
    ${P && P.s.length ? `<section class="panel"><h3>Recent seasons</h3><ul class="hlist">${P.s.slice().reverse().map(x => `<li>${esc(histSeasonText(lv, x))}</li>`).join("")}</ul></section>` : ""}
    ${aw.length ? `<section class="panel"><h3>Awards</h3><ul class="hlist">${aw.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
    ${books ? `<button class="btn ghost" data-a="rbook" data-v="${id}">${esc(`${s.town} record book`)}</button>` : ""}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- A record book ---------- */
function vRecordBook() {
  const id = APP.prog, h = id && findNamed(id), R = h && h[0].hist && h[0].hist.rb && h[0].hist.rb[id];
  if (!R) return `<div class="masthead"><h2 data-focus tabindex="-1">No record book yet</h2></div><button class="btn ghost" data-a="back">Back</button>`;
  const s = h[1], kinds = [["g", "Single games"], ["s", "Seasons"], ["c", "Careers"]];
  const entry = (k, e) => `${numText(e[0])}, ${e[1]}, ${k === "g" ? `${e[2]}${e[3] ? ` against ${e[3]}` : ""}` : k === "s" ? e[2] : `through ${e[2]}`}`;
  return `
    <div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">${esc(schoolName(s))}</p>
      <h2 data-focus tabindex="-1">Record book</h2>
      <p class="muted">The best marks by your players here, five deep, since you arrived. Only your games keep player stats.</p>
    </div>
    ${kinds.map(([k, nm]) => `<section class="panel"><h3>${nm}</h3>${RB_CATS.filter(([c]) => R[k][c] && R[k][c].length).map(([c, label]) => `<h4>${label}</h4><ol class="hlist">${R[k][c].map(e => `<li>${esc(entry(k, e))}</li>`).join("")}</ol>`).join("") || "<p>None yet.</p>"}</section>`).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Taps ---------- */
function histAct(a, ds) {
  const A = APP.hi = APP.hi || { tab: "champs", lv: SEASON ? worldLvl(SEASON) : "hs" };
  switch (a) {
    case "history": if (APP.screen !== "history") APP.histBack = APP.screen; APP.screen = "history"; scrollTop(); return true;
    case "hitab": if (HI_TABS.some(x => x[0] === ds.v)) { A.tab = ds.v; A.more = 1; focusNext = { id: ds.v === "programs" && !hiMine().length ? "hisearch" : "hihead" }; } return true;
    case "hilv": if (HI_LEVELS.some(x => x[0] === ds.v)) { A.lv = ds.v; A.more = 1; focusNext = { id: "hihead" }; } return true;
    case "hicls": if (CLASSES.includes(ds.v)) { A.cls = ds.v; focusNext = { id: "hihead" }; } return true;
    case "hidv": if (DIVS[ds.v]) { A.dv = ds.v; focusNext = { id: "hihead" }; } return true;
    case "hiclv": if (COL_LEVELS[ds.v]) { A.clv = ds.v; A.conf = null; } return true;
    case "hiconf": A.conf = ds.v; focusNext = { id: "hiconfhead" }; return true;
    case "himore": A.more = (A.more || 1) + 1; return true;
    case "higo": focusNext = { id: "hifound" }; return true;
    case "program": if (findNamed(ds.v)) { if (APP.screen !== "program") APP.progBack = APP.screen; APP.prog = ds.v; APP.screen = "program"; scrollTop(); } return true;
    case "rbook": if (findNamed(ds.v)) { if (APP.screen !== "rbook") APP.rbBack = APP.screen; APP.prog = ds.v; APP.screen = "rbook"; scrollTop(); } return true;
  }
  return false;
}
// Where Back goes from these screens
function histBackTo() {
  if (APP.screen === "rbook") return SCREENS[APP.rbBack] && APP.rbBack !== "rbook" ? APP.rbBack : "history";
  if (APP.screen === "program") return SCREENS[APP.progBack] && !["program", "rbook"].includes(APP.progBack) ? APP.progBack : "history";
  return SCREENS[APP.histBack] && !["history", "program", "rbook"].includes(APP.histBack) ? APP.histBack : "home";
}
// Text boxes on Milestone 10's screens (ui_career.js typed)
function m10Typed(k, v) {
  if (k === "hisearch") { hiSearch = String(v); return true; }
  if (k === "nmpq") { const N = APP.nm = APP.nm || { tab: "col" }; (N.two = N.two || { a: null, b: null, q: "" }).q = String(v); return true; }
  if (k === "nmrname") { (APP.nm = APP.nm || { tab: "col" }).rname = String(v); return true; }
  return false;
}
