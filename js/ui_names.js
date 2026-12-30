// Friday to Sunday: the names screen (Milestone 4). From the top (Milestone 19): upload a names file, use
// the names from another save slot, download yours or the template, then rename by hand: any school,
// conference or bowl, grouped by level and conference (or class and district), the pro league's teams,
// divisions and names (Milestone 5), with a search; and at the bottom, pasting and copying a list.
// Milestone 10: each school's prestige and color, rivalries, conference swaps (Realignment), and the
// fill-in template, with a report after loading.
"use strict";

let nmSearch = "", nmImport = "", nmMsg = "", nmBad = [], nmMoved = [], nmLost = [], nmTmpl = null, nmShown = false, nmPresDirty = false, nmBusy = false;
const NM_TABS = [["col", "College"], ["hs", "High school"], ["pro", "Pros"], ["bowls", "Bowls"], ["riv", "Rivalries"], ["swap", "Realignment"], ["find", "Search"]];
// The kinds of file the picker offers: plain text, which is what a chatbot or a notes app saves
const NAMES_ACCEPT = ".txt,.md,.csv,text/plain,text/markdown,text/csv";
const NO_NAMES = "No names found. Each line looks like: school c12: Lakeshore State / Panthers / LSU";
// Why a list with nothing in it to load can't be read, when one answer covers every line: it isn't plain text
// (a Word document, say), or it's a plain list of teams with no ids, so nothing says which team gets which
// name. "" when it does have ids, and the lines themselves are the thing to show.
const ID_LINE = /\b(?:school|conference|division|rivalry|swap)\s+[a-z]{1,2}\d|\bleague\s+(?:league|bowl|A|P)\s*:|\bbowl\s+[^:]+:/i;
function whyNoNames(text) {
  const t = String(text || "");
  if (/\u0000/.test(t) || /^PK\u0003/.test(t)) return "No names loaded. This isn't a plain text file. Save it as plain text, with a name ending in .txt, and upload that.";
  if (ID_LINE.test(t)) return "";
  const get = APP.screen === "names" && (hsWorld() || colWorld()) ? "Download the template on this screen" : "Start a career, open Rename schools and teams from the main menu and download the template there";
  return `No names loaded. This list doesn't have the game's team ids, so the game can't tell which team each name is for. ${get}. Then put your names in it, keeping every id, and upload it. An AI chatbot can do that if you give it the template and your list.`;
}
const TEMPLATE_PARTS = [["all", "the whole template"], ["col", "the college template"], ["hs", "the high school template"], ["pro", "the pro template"], ["riv", "the rivalries"]];
// A school's fields, in a group named for the school: name, mascot, abbreviation, prestige and color
function nameFields(s, tl, ml) {
  const id = s.id, own = `${s.town0 != null ? s.town0 : s.town} ${s.mascot0 != null ? s.mascot0 : s.mascot}`;
  const field = (part, label, val) => `<div class="form"><label for="nm-${id}-${part}">${label}</label><input type="text" id="nm-${id}-${part}" data-in="nm|s|${part}|${id}" value="${esc(val)}" maxlength="${part === "a" ? ABBR_LEN : NAME_LEN}" autocomplete="off" autocapitalize="${part === "a" ? "characters" : "words"}" spellcheck="false"></div>`;
  const pres = `<div class="form"><label for="nm-${id}-p">Prestige, 1 to 99 (now ${Math.round(s.trad == null ? 50 : s.trad)}, ${tradWord(s.trad)})</label><input type="number" inputmode="numeric" min="1" max="99" id="nm-${id}-p" data-in="nm|s|p|${id}" value="${NAMES.s[id] && NAMES.s[id].p != null ? NAMES.s[id].p : ""}" autocomplete="off"></div>`;
  const color = `<div class="form"><label for="nm-${id}-k">Color</label><select id="nm-${id}-k" data-in="nm|s|k|${id}">${SCHOOL_COLORS.map(c => `<option value="${esc(c[1])}"${c[1] === s.colorName ? " selected" : ""}>${esc(c[1])}</option>`).join("")}</select></div>`;
  const vv = NAMES.s[id] && NAMES.s[id].v, acad = isCollege(s.cls) ? `<div class="form"><label for="nm-${id}-v">Service academy (no transfers in)</label><select id="nm-${id}-v" data-in="nm|s|v|${id}">${[["auto", `By its name (now ${isAcademy(Object.assign({}, s, { id: "" })) ? "yes" : "no"})`], ["yes", "Yes"], ["no", "No"]].map(([v, t]) => `<option value="${v}"${(v === "yes" && vv === 1) || (v === "no" && vv === 0) || (v === "auto" && vv == null) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>` : "";
  return `<div role="group" aria-label="${esc(own)}" class="nmgroup"><p class="sechead" aria-hidden="true">${esc(own)}${s.town0 != null && (s.town !== s.town0 || s.mascot !== s.mascot0) ? ` · now ${esc(schoolName(s))}` : ""}</p>${field("t", tl || "Name", s.town)}${field("m", ml || "Mascot", s.mascot)}${field("a", "Scoreboard abbreviation", s.abbr)}${pres}${color}${acad}</div>`;
}
const confField = c => `<div class="form"><label for="nm-${c.id}">${c.cls === "PRO" ? "Division name" : "Conference name"}</label><input type="text" id="nm-${c.id}" data-in="nm|c||${c.id}" value="${esc(c.name)}" maxlength="${NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>`;
const nmSeg = (a, opts, cur, label) => `<div style="display:grid;gap:6px" role="group" aria-label="${label}"><span class="eyebrow" aria-hidden="true">${label}</span><div class="seg">${opts.map(([v, nm]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${nm}</button>`).join("")}</div></div>`;
// Where a school is: "Class 3A, District 2", "FBS, Heartland Conference", "Atlantic North"
function namePlace(W, s) {
  if (isPro(s.cls)) { const d = W.confs.find(c => c.id === s.conf); return d ? d.name : capFirst(PRO_LEAGUE); }
  if (isCollege(s.cls)) { const c = (W.confs || []).find(x => x.id === s.conf); return `${levelName(s.cls)}, ${c ? c.name : "independent"}`; }
  return `Class ${s.cls}, District ${s.district}`;
}
// Two schools for a rivalry or a swap, found by searching (APP.nm.two: { a, b, q }); college only for a swap
function twoPicker(colOnly) {
  const T = APP.nm.two || (APP.nm.two = { a: null, b: null, q: "" }), which = !T.a ? "a" : !T.b ? "b" : null;
  const line = (k, label) => { const h = T[k] && findNamed(T[k]); return h ? `<p>${esc(`${label}: ${schoolName(h[1])}, ${namePlace(h[0], h[1])}.`)} <button class="btn ghost slim" data-a="nmpclear" data-v="${k}">Change the ${label.toLowerCase()}</button></p>` : ""; };
  let find = "";
  if (which) {
    const q = cleanNameText(T.q).toLowerCase(), hits = [];
    if (q.length >= 2) [SEASON, OTHER, THIRD].forEach(W => { if (!W || !W.schools || (colOnly && W.lvl !== "col")) return; for (const id in W.schools) { const s = W.schools[id]; if (id !== T.a && `${schoolName(s)} ${s.town0 || ""}`.toLowerCase().includes(q) && hits.length < 12) hits.push([W, s]); } });
    find = `<div class="form"><label for="nmpq">Search for the ${which === "a" ? "first" : "second"} ${colOnly ? "program" : "school"}</label><input type="search" id="nmpq" data-in="nmpq" data-enter="nmpgo" value="${esc(T.q)}" maxlength="${NAME_LEN}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="btn ghost" data-a="nmpgo">Search</button>
      ${q.length >= 2 ? `<p class="sechead" role="heading" aria-level="4" id="nmphead" tabindex="-1">${hits.length ? plural(hits.length, "match", "matches") : "Nothing matches"}</p><ul class="hlist">${hits.map(([W, s]) => `<li><button class="rowbtn" data-a="nmpset" data-v="${s.id}">${esc(`${schoolName(s)}, ${namePlace(W, s)}`)}</button></li>`).join("")}</ul>` : ""}`;
  }
  return `${line("a", "First school")}${line("b", "Second school")}${find}`;
}
// A rivalry's box: its name, the series, and a button to end it
function rivalryField(W, r) {
  const k = rvKey(r.a, r.b), label = `Rivalry: ${schoolName(W.schools[r.a])} and ${schoolName(W.schools[r.b])}`;
  return `<div role="group" aria-label="${esc(label)}" class="nmgroup"><p class="sechead" aria-hidden="true">${esc(label)}</p>
    <div class="form"><label for="nmr-${k}">Name of the game</label><input type="text" id="nmr-${k}" data-in="nm|r|${r.a}|${r.b}" value="${esc(r.nm)}" maxlength="${NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>
    <p class="muted">${esc(rvSeriesText(W, r.a, r.b))}</p>
    <button class="btn ghost slim" data-a="nmrend" data-v="${k}">${confirming === `nmrend${k}` ? "Tap again to end this rivalry" : "End this rivalry"}</button></div>`;
}
function vNames() {
  const N = APP.nm = APP.nm || { tab: "col" }, W = colWorld(), H = hsWorld();
  if (!NM_TABS.some(t => t[0] === N.tab)) N.tab = "col";
  let body = "";
  if (N.tab === "col") {
    if (!W) body = `<p>Start a career to rename the colleges.</p>`;
    else {
      const lvl = N.lvl || "P4", confs = W.confs.filter(c => c.cls === lvl), indep = Object.values(W.schools).filter(s => s.cls === lvl && !s.conf);
      const conf = N.conf && (N.conf === "ind" || confs.some(c => c.id === N.conf)) ? N.conf : null;
      body = `${nmSeg("nmlvl", COL_ORDER.map(c => [c, c === "P4" ? "Power" : c === "G5" ? "FBS" : c]), lvl, "Level")}
        <h3 id="nmhead" tabindex="-1">${esc(levelName(lvl))}</h3>
        <ul class="hlist">${confs.map(c => `<li><button class="rowbtn" data-a="nmconf" data-v="${c.id}" aria-pressed="${conf === c.id}">${esc(`${c.name}, ${plural(c.ids.length, "school")}`)}</button></li>`).join("")}${indep.length ? `<li><button class="rowbtn" data-a="nmconf" data-v="ind" aria-pressed="${conf === "ind"}">${esc(`Independents, ${plural(indep.length, "school")}`)}</button></li>` : ""}</ul>`;
      if (conf) {
        const c = W.confs.find(x => x.id === conf), list = c ? c.ids.map(id => W.schools[id]) : indep;
        body += `<section class="panel"><h3 id="nmconfhead" tabindex="-1">${esc(c ? c.name : "Independents")}</h3>${c ? confField(c) : ""}${list.map(s => nameFields(s)).join("")}</section>`;
      }
    }
  } else if (N.tab === "hs") {
    if (!H) body = `<p>Start a career to rename the high schools.</p>`;
    else {
      const cls = N.cls || "1A", d = N.dist || 0;
      body = `${nmSeg("nmcls", CLASSES.map(c => [c, c]), cls, "Class")}
        <h3 id="nmhead" tabindex="-1">${esc(`Class ${cls}`)}</h3>
        <div class="choices">${classDistricts(cls).map(x => `<button class="btn ghost" data-a="nmdist" data-v="${x.n}" aria-pressed="${d === x.n}">District ${x.n}</button>`).join("")}</div>`;
      if (d) body += `<section class="panel"><h3 id="nmconfhead" tabindex="-1">${esc(`Class ${cls}, District ${d}`)}</h3>${classDistricts(cls)[d - 1].ids.map(id => H.schools[id]).filter(Boolean).map(s => nameFields(s)).join("")}</section>`;
    }
  } else if (N.tab === "pro") {
    const P = proWorld();
    if (!P) body = `<p>Start a career to rename the pro teams.</p>`;
    else {
      const lf = (k, label) => `<div class="form"><label for="nml-${k}">${label}</label><input type="text" id="nml-${k}" data-in="nm|l|${k}|" value="${esc(leagueName(k))}" maxlength="${NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>`;
      const div = N.pdiv && P.confs.some(c => c.id === N.pdiv) ? P.confs.find(c => c.id === N.pdiv) : null;
      body = `<h3 id="nmhead" tabindex="-1">The league</h3>
        ${lf("league", "League name")}${lf("bowl", "Championship game")}${PRO_CONF_IDS.map(cf => lf(cf, `Conference name (now the ${PRO_CONF_NAMES[cf]})`)).join("")}
        <p class="sechead" role="heading" aria-level="4">Divisions</p>
        <ul class="hlist">${P.confs.map(c => `<li><button class="rowbtn" data-a="nmpdiv" data-v="${c.id}" aria-pressed="${div === c}">${esc(`${c.name}, ${plural(c.ids.length, "team")}`)}</button></li>`).join("")}</ul>`;
      if (div) body += `<section class="panel"><h3 id="nmconfhead" tabindex="-1">${esc(div.name)}</h3>${confField(div)}${div.ids.map(id => P.schools[id]).map(s => nameFields(s, "City", "Nickname")).join("")}</section>`;
    }
  } else if (N.tab === "bowls") {
    body = `<h3 id="nmhead" tabindex="-1">Bowls</h3><p class="muted">The first six host the playoff games.</p>${allBowls().map((b, k) => `<div class="form"><label for="nmb${k}">${esc(b)}</label><input type="text" id="nmb${k}" data-in="nm|b||${esc(b)}" value="${esc(bowlAs(b))}" maxlength="${NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>`).join("")}`;
  } else if (N.tab === "riv") body = rivalriesTab(N);
  else if (N.tab === "swap") body = swapsTab(N);
  else {
    const q = cleanNameText(nmSearch).toLowerCase(), hits = [];
    if (q.length >= 2) [W, H, proWorld()].forEach(se => { if (se) for (const id in se.schools) { const s = se.schools[id], txt = `${schoolName(s)} ${s.town0 || ""} ${s.mascot0 || ""}`.toLowerCase(); if (txt.includes(q) && hits.length < 30) hits.push(s); } });
    const confHits = q.length >= 2 ? [W, proWorld()].filter(Boolean).flatMap(se => se.confs).filter(c => `${c.name} ${c.name0 || ""}`.toLowerCase().includes(q)).slice(0, 10) : [];
    body = `<div class="form"><label for="nmsearch">Search for a school, team, conference or division</label><input type="search" id="nmsearch" data-in="nmsearch" data-enter="nmgo" value="${esc(nmSearch)}" maxlength="${NAME_LEN}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="btn ghost" data-a="nmgo">Search</button>
      <h3 id="nmhead" tabindex="-1">${esc(q.length < 2 ? "Type at least two letters" : hits.length + confHits.length ? `${plural(hits.length + confHits.length, "match", "matches")}${hits.length >= 30 ? ", the first 30 schools" : ""}` : "Nothing matches")}</h3>
      ${confHits.map(confField).join("")}${hits.map(s => isPro(s.cls) ? nameFields(s, "City", "Nickname") : nameFields(s)).join("")}`;
  }
  return `
    <div class="masthead">
      <p class="eyebrow">Names</p>
      <h2 data-focus tabindex="-1">Rename schools and teams</h2>
      <p class="muted">The game comes with made-up names. Upload a file to change a lot of them at once, or rename by hand further down. Names belong to the career you're in.</p>
    </div>
    ${nmMsg ? `<p class="banner" id="nmmsg" tabindex="-1">${esc(nmMsg)}</p>` : ""}
    ${loadReport()}
    <section class="panel"><h3><label for="namesfile">Upload a names file</label></h3>
      <input type="file" id="namesfile" accept="${NAMES_ACCEPT}">
      <p class="muted">A text file made from the template, which you can download further down. Each line starts with a team's id, so a plain list of team names won't load. It adds to the names you have, and replaces any for the same team.</p>
    </section>
    ${sourcesPanel()}
    <section class="panel"><h3>Download</h3>
      <button class="btn ghost" data-a="nmfile"${namesCount() ? "" : " disabled"}>Download my names</button>
      <p class="muted">${esc(namesCount() ? `The ${plural(namesCount(), "name")} you've changed, as a file to keep or share.` : "You haven't changed any names yet.")}</p>
      ${W || H ? `<button class="btn ghost" data-a="nmtmplfile">Download the template</button>
      <p class="muted">Every team, conference, bowl and rivalry, as it is now. Change what you like, or have an AI chatbot do it with the ids kept, then upload it here.</p>` : `<p class="muted">Start a career to download the template, a file with every team to fill in.</p>`}
    </section>
    <section class="panel"><h3>Rename by hand</h3>
      <p class="muted">Clear a box to go back to the game's name.</p>
      ${nmSeg("nmtab", NM_TABS, N.tab, "Show")}
      ${body}
    </section>
    ${pastePanel()}
    <button class="btn ghost" data-a="nmreset"${namesCount() ? "" : " disabled"}>${confirming === "nmreset" ? "Tap again to go back to the game's names" : "Go back to the game's own names"}</button>
    <button class="btn ghost" data-a="back">Back</button>`;
}
// After loading: the lines the game couldn't read, and the colleges that changed conference or had no spot
// because the names were for the other college setup
function loadReport() {
  return `${nmBad.length ? `<section class="panel"><h3>Lines the game couldn't read</h3><ul class="hlist">${nmBad.slice(0, 12).map(b => `<li>${esc(badLine(b))}</li>`).join("")}</ul>${nmBad.length > 12 ? `<p>${esc(`And ${plural(nmBad.length - 12, "more line")}.`)}</p>` : ""}</section>` : ""}${movedFolds(nmMoved, nmLost)}`;
}
const badLine = b => `Line ${b.line}: ${b.why}. It reads: ${b.text}`;
const nameFold = (head, list) => (list && list.length ? `<details><summary>${esc(head)}</summary><ul class="hlist">${list.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>` : "");
const movedFolds = (moved, lost) => nameFold(`${plural((moved || []).length, "college")} in a different conference`, moved) + nameFold(`${plural((lost || []).length, "college")} with no spot`, lost);
// Names from your other careers (and from worlds saved before each career kept its own)
function sourcesPanel() {
  const src = nameSources();
  return `<section class="panel"><h3>Names from another save slot</h3>
    ${src.length ? src.map(x => { const k = `nmslot${x.v}`; return `<button class="btn ghost" data-a="nmslot" data-v="${esc(x.v)}"${nmBusy ? " disabled" : ""}>${esc(confirming === k ? `Tap again to load ${plural(x.n, "name")} from ${x.nm}` : `${capFirst(x.nm)}${x.who ? `, ${x.who}` : ""}, ${plural(x.n, "name")}`)}</button>${x.v[0] === "w" ? `
      <p class="muted">Saved before each career kept its own names. <button class="btn ghost slim" data-a="nmspare" data-v="${esc(x.v.slice(1))}">${esc(confirming === `nmspare${x.v.slice(1)}` ? "Tap again to delete them" : `Delete the names from ${x.nm}`)}</button></p>` : ""}`; }).join("")
      : `<p class="muted">Your other careers show up here once they have names of their own.</p>`}
    </section>`;
}
// Rivalries by level and conference (or class and district), each with its name and series, and a
// rivalry to start between two schools
function rivalriesTab(N) {
  const lv = N.rlv || "col", Wd = worldOfLvl(lv);
  let list = "";
  if (!Wd) list = `<p>Start a career to see the rivalries.</p>`;
  else {
    const rv = rvList(lv, Wd.world);
    let ids = null, head = "";
    if (lv === "col") {
      const lvl = N.lvl || "P4", confs = Wd.confs.filter(c => c.cls === lvl), conf = N.conf && (N.conf === "ind" || confs.some(c => c.id === N.conf)) ? N.conf : null;
      list = `${nmSeg("nmlvl", COL_ORDER.map(c => [c, c === "P4" ? "Power" : c === "G5" ? "FBS" : c]), lvl, "Level")}
        <ul class="hlist">${confs.map(c => `<li><button class="rowbtn" data-a="nmconf" data-v="${c.id}" aria-pressed="${conf === c.id}">${esc(c.name)}</button></li>`).join("")}<li><button class="rowbtn" data-a="nmconf" data-v="ind" aria-pressed="${conf === "ind"}">Independents</button></li></ul>`;
      if (conf) { const c = Wd.confs.find(x => x.id === conf); ids = c ? c.ids : Object.keys(Wd.schools).filter(id => Wd.schools[id].cls === lvl && !Wd.schools[id].conf); head = c ? c.name : "Independents"; }
    } else if (lv === "hs") {
      const cls = N.cls || "1A", d = N.dist || 0;
      list = `${nmSeg("nmcls", CLASSES.map(c => [c, c]), cls, "Class")}<div class="choices">${classDistricts(cls).map(x => `<button class="btn ghost" data-a="nmdist" data-v="${x.n}" aria-pressed="${d === x.n}">District ${x.n}</button>`).join("")}</div>`;
      if (d) { ids = classDistricts(cls)[d - 1].ids; head = `Class ${cls}, District ${d}`; }
    } else { ids = Object.keys(Wd.schools); head = "Every pro rivalry"; }
    if (ids) {
      const set = new Set(ids), pairs = rv.pairs.filter(r => set.has(r.a) || set.has(r.b));
      list += `<section class="panel"><h3 id="nmconfhead" tabindex="-1">${esc(head)}</h3>${pairs.length ? pairs.map(r => rivalryField(Wd, r)).join("") : "<p>No rivalries here.</p>"}</section>`;
    }
  }
  return `${nmSeg("nmrlv", [["col", "College"], ["hs", "High school"], ["pro", "Pros"]], lv, "Level")}
    <h3 id="nmhead" tabindex="-1">Rivalries</h3>
    <p class="muted">Rivals play every year: high schools in the week their districts meet, college rivals in one conference in the last week of conference play, and others in week 1, 2 or 3. A school can have two rivals. Starting one replaces the rivalry a school began with.</p>
    ${list}
    <section class="panel"><h3>Start a rivalry</h3>
      <p class="muted">High school rivals must be in one class, in districts that play each other: the same district, districts 1 to 4, or districts 5 to 8. Pro rivals must share a division.</p>
      ${twoPicker(false)}
      <div class="form"><label for="nmrname">Name of the game (or leave it empty for one made up)</label><input type="text" id="nmrname" data-in="nmrname" value="${esc(APP.nm.rname || "")}" maxlength="${NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>
      <button class="btn" data-a="nmrstart"${APP.nm.two && APP.nm.two.a && APP.nm.two.b ? "" : " disabled"}>Start this rivalry</button>
    </section>`;
}
// Conference swaps: two programs trade places from the next season, and the swaps so far, in order
function swapsTab() {
  const W = colWorld();
  if (!W) return `<p>Start a career to move college programs.</p>`;
  const X = NAMES.x || [];
  return `<h3 id="nmhead" tabindex="-1">Realignment</h3>
    <p class="muted">Two college programs trade places: each takes the other's conference and level, and every conference keeps its size. A swap takes effect when the next college season starts. Each program keeps its players and its history.</p>
    ${twoPicker(true)}
    <button class="btn" data-a="nmswap"${APP.nm.two && APP.nm.two.a && APP.nm.two.b ? "" : " disabled"}>Swap these two from next season</button>
    <section class="panel"><h3>Swaps so far</h3>${X.length ? `<ol class="hlist">${X.map(([a, b], i) => `<li>${esc(`${W.schools[a] ? schoolName(W.schools[a]) : a} and ${W.schools[b] ? schoolName(W.schools[b]) : b}.`)} <button class="btn ghost slim" data-a="nmswapundo" data-v="${i}">${confirming === `nmswapundo${i}` ? "Tap again to take it back" : "Take this swap back"}</button></li>`).join("")}</ol>
      <p class="muted">${esc(`With every swap, next season: ${X.slice(-3).map(([a, b]) => W.schools[a] && W.schools[b] ? swapText(W, a, b) : "").filter(Boolean).join("; ")}.`)}</p>` : "<p>None yet.</p>"}</section>`;
}
// Pasting and copying, for anyone who'd rather not use files: a list to load, your names, and the template
// whole or by part
function pastePanel() {
  const have = !!(hsWorld() || colWorld() || proWorld());
  return `<section class="panel"><h3>Paste or copy</h3>
    <div class="form"><label for="nmin">Paste a list of names</label><textarea id="nmin" data-in="nmimport" spellcheck="false" autocomplete="off">${esc(nmImport)}</textarea></div>
    <button class="btn ghost" data-a="nmload">Load these names</button>
    <button class="btn ghost" data-a="nmcopy"${namesCount() ? "" : " disabled"}>Copy my names</button>
    ${nmShown && namesCount() ? `<div class="form"><label for="nmout">Your names (${namesCount()})</label><textarea id="nmout" readonly spellcheck="false">${esc(namesFileText())}</textarea></div>` : ""}
    ${have ? `<div class="choices">${TEMPLATE_PARTS.map(([k, nm]) => `<button class="btn ghost" data-a="nmtmpl" data-v="${k}">Copy ${nm}</button>`).join("")}</div>
    ${nmTmpl ? `<div class="form"><label for="nmtmplout">${esc(`The template: ${(TEMPLATE_PARTS.find(x => x[0] === nmTmpl.part) || ["", ""])[1]}`)}</label><textarea id="nmtmplout" readonly spellcheck="false">${esc(nmTmpl.text)}</textarea></div>` : ""}` : ""}
  </section>`;
}
// Typing in a box renames as you go, without redrawing the screen
function nameTyped(k, v) {
  const [, kind, part, id] = k.split("|");
  if (kind === "s") { renameSchool(id, part, v); if (part === "p") nmPresDirty = true; }
  else if (kind === "c") renameConf(id, v);
  else if (kind === "b") renameBowl(id, v);
  else if (kind === "l") renameLeague(part, v);
  else if (kind === "r") {
    // (a rivalry's name; an empty box takes a rivalry from the seed back to its own name)
    const a = part, b = id, t = cleanNameText(v), gen = worldOfLvl(rvLvlOf(a)) && rvGenerated(rvLvlOf(a), worldOfLvl(rvLvlOf(a)).world).some(r => rvKey(r.a, r.b) === rvKey(a, b));
    if (t) nameRivalry(a, b, t);
    else if (gen && NAMES.r && NAMES.r[rvKey(a, b)] && NAMES.r[rvKey(a, b)] !== "-") { delete NAMES.r[rvKey(a, b)]; storeNames(); }
  }
  save();
}
// Puts text on the clipboard: done(true) if it got there
function clipText(txt, done) {
  let p = null;
  try { if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) p = navigator.clipboard.writeText(txt); } catch (e) { p = null; }
  if (p && p.then) p.then(() => done(true), () => done(false)); else done(false);
}
// What's in a file or a pasted list: its text, with the college setup it's for when that's known. A world
// file from before 1.12 gives up its names, and a save says where it goes. { text, lay } or { err }.
async function readNamesSource(text) {
  if (isWorldCode(text)) {
    const r = await worldCodeNames(text);
    return r.err ? r : { text: namesText(r.names), lay: r.names.lay };
  }
  if (/FTS1Z?\.[A-Za-z0-9+/]{20}/.test(String(text))) return { err: "That's a save, not a names file. Open it from Cloud saves and save codes, on the main menu." };
  return { text: String(text), lay: 0 };
}
// What loading says: what changed, and anything that couldn't be read or fit. from: "career 2" for a slot's
function namesLoaded(r, from, text) {
  const why = !r.n && r.bad.length ? whyNoNames(text) : "";
  if (why) { nmSay(why); return; }
  const C = colWorld(), nm = id => { const s = C && C.schools[id]; return s ? `${s.town}, now in ${s.conf ? `the ${(C.confs.find(c => c.id === s.conf) || { name: "" }).name}` : "no conference"}` : ""; };
  nmBad = r.bad; nmMoved = r.moved.map(x => nm(x[1])).filter(Boolean); nmLost = r.lost;
  const setup = r.moved.length || r.lost.length ? ` They're for the ${namesNow().lay === 1 ? "newer" : "older"} college setup, so ${andList([r.moved.length ? `${plural(r.moved.length, "college is", "colleges are")} in a different conference` : "", r.lost.length ? `${plural(r.lost.length, "college has", "colleges have")} no spot` : ""].filter(Boolean))}. The lists are below.` : "";
  const bad = r.bad.length ? ` ${plural(r.bad.length, "line")} couldn't be read, listed below.` : "";
  nmMsg = !r.n ? (r.bad.length ? `No names loaded.${bad}` : NO_NAMES)
    : `Loaded ${from ? `the names from ${from}` : plural(r.n, "line")}. ${r.diff ? `Changed: ${r.diff}.` : "Nothing changed: you already have these names."}${setup}${bad}${r.later ? " Swaps and new rivalries start with next season's schedule." : ""}`;
  if (!hsWorld() && r.n) nmMsg += " They're ready for the next career you start here.";
  focusNext = { id: "nmmsg" };
}
const nmSay = msg => { nmMsg = msg; nmBad = []; nmMoved = []; nmLost = []; focusNext = { id: "nmmsg" }; };
// Loads a file's text or a pasted one, wherever it came from; ok() once it has names
function loadNamesFrom(text, ok) {
  readNamesSource(text).then(r => {
    if (r.err) nmSay(r.err);
    else { const x = namesLoad(r.text, r.lay); namesLoaded(x, null, r.text); if (x.n && ok) ok(); }
    save(); render();
  }, () => { nmSay("Those names couldn't be read."); render(); });
}
function openNamesFile(file) {
  if (!file || !file.text || APP.screen !== "names") return;
  file.text().then(t => loadNamesFrom(t), () => { nmSay("That file couldn't be read."); render(); });
}
// The names from another slot, or from a world saved before each career kept its own
function loadSource(v) {
  const x = nameSources().find(y => y.v === v);
  if (!x || nmBusy) return;
  nmBusy = true;
  sourceNames(v).catch(() => null).then(names => {
    nmBusy = false;
    if (APP.screen !== "names") return;
    if (names) namesLoaded(namesLoad(namesText(names), names.lay), x.nm); else nmSay("Those names couldn't be read.");
    save(); render();
  });
}
// A names file or the template, handed to the share sheet or downloaded
function saveNamesFile(name, txt, what) {
  saveTextFile(name, txt).then(r => {
    nmSay(r === "shared" ? `${what} saved as a file.` : r === "canceled" ? "No file was saved." : r === "download" ? `${what} downloading as a text file.` : "The file couldn't be made. Copy the text instead, at the bottom of this screen.");
    render();
  });
}
function namesAct(a, ds) {
  const N = APP.nm = APP.nm || { tab: "col" };
  switch (a) {
    case "names": APP.namesBack = APP.screen === "names" ? APP.namesBack : APP.screen; APP.screen = "names"; readSlots(); nmSay(""); focusNext = null; nmTmpl = null; nmShown = false; scrollTop(); return true;
    case "nmtab": if (NM_TABS.some(t => t[0] === ds.v)) { N.tab = ds.v; nmSay(""); focusNext = { id: ds.v === "find" ? "nmsearch" : "nmhead" }; } return true;
    case "nmlvl": N.lvl = ds.v; N.conf = null; focusNext = { id: "nmhead" }; return true;
    case "nmconf": N.conf = ds.v; focusNext = { id: "nmconfhead" }; return true;
    case "nmcls": N.cls = ds.v; N.dist = 0; focusNext = { id: "nmhead" }; return true;
    case "nmpdiv": N.pdiv = ds.v; focusNext = { id: "nmconfhead" }; return true;
    case "nmdist": N.dist = +ds.v || 0; focusNext = { id: "nmconfhead" }; return true;
    case "nmrlv": if (["col", "hs", "pro"].includes(ds.v)) { N.rlv = ds.v; N.conf = null; N.dist = 0; focusNext = { id: "nmhead" }; } return true;
    case "nmgo": focusNext = { id: "nmhead" }; return true;
    // The two schools for a rivalry or a swap
    case "nmpgo": focusNext = { id: "nmphead" }; return true;
    case "nmpset": { const T = N.two || (N.two = { a: null, b: null, q: "" }); if (findNamed(ds.v)) { if (!T.a) T.a = ds.v; else T.b = ds.v; T.q = ""; announce(`${schoolName(findNamed(ds.v)[1])} picked.`); focusNext = { id: T.b ? (N.tab === "swap" ? "nmhead" : "nmrname") : "nmpq" }; } return true; }
    case "nmpclear": { const T = N.two; if (T && (ds.v === "a" || ds.v === "b")) { T[ds.v] = null; if (ds.v === "a" && T.b) { T.a = T.b; T.b = null; } focusNext = { id: "nmpq" }; } return true; }
    case "nmrstart": {
      const T = N.two;
      if (!T || !T.a || !T.b) return true;
      const why = startRivalry(T.a, T.b, N.rname);
      nmMsg = why || `Rivals now: ${schoolName(findNamed(T.a)[1])} and ${schoolName(findNamed(T.b)[1])}, ${rvNow(T.a, T.b) ? rvNow(T.a, T.b).nm : ""}. They play every year from the next season's schedule.`;
      if (!why) { N.two = { a: null, b: null, q: "" }; N.rname = ""; }
      focusNext = { id: "nmmsg" }; return true;
    }
    case "nmrend": { if (!confirmed(`nmrend${ds.v}`)) return true; const ids = rvKeyIds(ds.v); if (ids) { endRivalry(ids[0], ids[1]); nmMsg = "That rivalry is over."; focusNext = { id: "nmmsg" }; } return true; }
    case "nmswap": {
      const T = N.two, C = colWorld();
      if (!T || !T.a || !T.b || !C || !C.schools[T.a] || !C.schools[T.b]) return true;
      addSwap(T.a, T.b);
      nmMsg = `From next season: ${swapText(C, T.a, T.b)}.`;
      N.two = { a: null, b: null, q: "" }; focusNext = { id: "nmmsg" }; return true;
    }
    case "nmswapundo": { if (!confirmed(`nmswapundo${ds.v}`)) return true; if (undoSwap(+ds.v)) { nmMsg = "That swap is taken back, from next season."; focusNext = { id: "nmmsg" }; } return true; }
    // Names from another slot, the files, and copying and pasting
    case "nmslot": if (confirmed(`nmslot${ds.v}`)) loadSource(ds.v); return true;
    case "nmspare": { if (!confirmed(`nmspare${ds.v}`)) return true; const w = oldWorld(ds.v); if (w && deleteSpare(ds.v)) nmSay(`Deleted the names from ${w.name}.`); return true; }
    case "nmfile": { const txt = namesFileText(); if (txt) saveNamesFile("friday-to-sunday-names.txt", txt, "Your names are"); return true; }
    case "nmcopy": {
      const txt = namesFileText();
      if (!txt) return true;
      nmShown = true;
      clipText(txt, ok => { nmSay(ok ? "Your names are copied. They're also in a box at the bottom of this screen." : "Your names are in a box at the bottom of this screen. Select all of the text and copy it."); render(); });
      return true;
    }
    case "nmtmpl": {
      const part = TEMPLATE_PARTS.some(x => x[0] === ds.v) ? ds.v : "all", txt = namesTemplate(part);
      if (!txt) return true;
      nmTmpl = { part, text: txt };
      clipText(txt, ok => { nmSay(ok ? `The template is copied: ${plural(txt.split("\n").length, "line")}. It's also in a box at the bottom of this screen.` : "The template is in a box at the bottom of this screen. Select all of its text and copy it."); render(); });
      return true;
    }
    case "nmtmplfile": { const txt = namesTemplate("all"); if (txt) saveNamesFile("friday-to-sunday-template.txt", txt, "The template is"); return true; }
    case "nmload": if (!nmImport.trim()) nmSay("Paste a list into the Paste a list of names box first."); else loadNamesFrom(nmImport, () => { nmImport = ""; }); return true;
    case "nmreset": if (!confirmed("nmreset")) return true; resetNames(); save(); nmSay("Back to the game's own names."); return true;
  }
  return false;
}
