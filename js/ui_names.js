// Friday to Sunday: the names screen (Milestone 4). Rename any school, conference or bowl, grouped by
// level and conference (or class and district), the pro league's teams, divisions and names (Milestone
// 5), with a search, and the list to copy out or load in.
// Milestone 10: each school's prestige and color, rivalries, conference swaps (Realignment), and the
// fill-in template to copy or download, with a report after loading.
"use strict";

let nmSearch = "", nmImport = "", nmMsg = "", nmBad = [], nmTmpl = null, nmPresDirty = false;
const NM_TABS = [["col", "College"], ["hs", "High school"], ["pro", "Pros"], ["bowls", "Bowls"], ["riv", "Rivalries"], ["swap", "Realignment"], ["find", "Search"], ["share", "Share"]];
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
  else if (N.tab === "find") {
    const q = cleanNameText(nmSearch).toLowerCase(), hits = [];
    if (q.length >= 2) [W, H, proWorld()].forEach(se => { if (se) for (const id in se.schools) { const s = se.schools[id], txt = `${schoolName(s)} ${s.town0 || ""} ${s.mascot0 || ""}`.toLowerCase(); if (txt.includes(q) && hits.length < 30) hits.push(s); } });
    const confHits = q.length >= 2 ? [W, proWorld()].filter(Boolean).flatMap(se => se.confs).filter(c => `${c.name} ${c.name0 || ""}`.toLowerCase().includes(q)).slice(0, 10) : [];
    body = `<div class="form"><label for="nmsearch">Search for a school, team, conference or division</label><input type="search" id="nmsearch" data-in="nmsearch" data-enter="nmgo" value="${esc(nmSearch)}" maxlength="${NAME_LEN}" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="btn ghost" data-a="nmgo">Search</button>
      <h3 id="nmhead" tabindex="-1">${esc(q.length < 2 ? "Type at least two letters" : hits.length + confHits.length ? `${plural(hits.length + confHits.length, "match", "matches")}${hits.length >= 30 ? ", the first 30 schools" : ""}` : "Nothing matches")}</h3>
      ${confHits.map(confField).join("")}${hits.map(s => isPro(s.cls) ? nameFields(s, "City", "Nickname") : nameFields(s)).join("")}`;
  } else body = shareTab();
  return `
    <div class="masthead">
      <p class="eyebrow">Names</p>
      <h2 data-focus tabindex="-1">Rename schools and teams</h2>
      <p class="muted">Any school, conference, bowl or pro team, and the pro league itself, can have a name you choose, and every school a prestige and a color. The game itself comes with made-up names. Names you type belong to this career's world${curWorld() ? `, ${esc(curWorld().name)}` : ""}: every career in it gets them, and the world can be downloaded from Your worlds on the main menu. Clear a box to go back to the game's name.</p>
    </div>
    ${nmMsg ? `<p class="banner" id="nmmsg" tabindex="-1">${esc(nmMsg)}</p>` : ""}
    ${nmBad.length ? `<section class="panel"><h3>Lines the game couldn't read</h3><ul class="hlist">${nmBad.slice(0, 12).map(b => `<li>${esc(`Line ${b.line}: ${b.why}. It reads: ${b.text}`)}</li>`).join("")}</ul>${nmBad.length > 12 ? `<p>${esc(`And ${plural(nmBad.length - 12, "more line")}.`)}</p>` : ""}</section>` : ""}
    ${nmSeg("nmtab", NM_TABS, N.tab, "Show")}
    <section class="panel">${body}</section>
    <button class="btn ghost" data-a="back">Back</button>`;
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
    <p class="muted">Rivals play every year: high schools in the week their districts meet, college rivals in one conference in the last week of conference play, and others in week 1, 2 or 3. A school can have two rivals. Starting one ends the school's rivalry from the start of the world.</p>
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
    <section class="panel"><h3>Swaps in this world</h3>${X.length ? `<ol class="hlist">${X.map(([a, b], i) => `<li>${esc(`${W.schools[a] ? schoolName(W.schools[a]) : a} and ${W.schools[b] ? schoolName(W.schools[b]) : b}.`)} <button class="btn ghost slim" data-a="nmswapundo" data-v="${i}">${confirming === `nmswapundo${i}` ? "Tap again to take it back" : "Take this swap back"}</button></li>`).join("")}</ol>
      <p class="muted">${esc(`With every swap, next season: ${X.slice(-3).map(([a, b]) => W.schools[a] && W.schools[b] ? swapText(W, a, b) : "").filter(Boolean).join("; ")}.`)}</p>` : "<p>None yet.</p>"}</section>`;
}
// The list of your names, and the fill-in template
function shareTab() {
  const txt = namesText(), have = !!(hsWorld() || colWorld() || proWorld());
  return `<h3 id="nmhead" tabindex="-1">Share your names</h3>
    <p class="muted">Copy the list to keep it, share it, or move it to another device, and paste a list here to load it. Loading adds to the names you have.</p>
    <div class="form"><label for="nmout">Your names (${namesCount()})</label><textarea id="nmout" readonly spellcheck="false">${esc(txt)}</textarea></div>
    <button class="btn ghost" data-a="nmcopy"${txt ? "" : " disabled"}>Copy the list</button>
    <section class="panel"><h3>The fill-in template</h3>
      <p class="muted">Every school, conference, bowl and rivalry in this world, with notes that say what each line is: fill it in yourself, or give it to an AI chatbot and ask it to keep the ids. Paste the result below, or open it as a file. Real names are yours to type: the game only comes with made-up ones. Players share worlds on the Discord server.</p>
      ${have ? `<div class="choices">${TEMPLATE_PARTS.map(([k, nm]) => `<button class="btn ghost" data-a="nmtmpl" data-v="${k}">Copy ${nm}</button>`).join("")}</div>
      <button class="btn ghost" data-a="nmtmplfile">Download the whole template</button>
      ${nmTmpl ? `<div class="form"><label for="nmtmplout">${esc(`The template: ${(TEMPLATE_PARTS.find(x => x[0] === nmTmpl.part) || ["", ""])[1]}`)}</label><textarea id="nmtmplout" readonly spellcheck="false">${esc(nmTmpl.text)}</textarea></div>` : ""}`
      : `<p>Start a career to make the template.</p>`}
    </section>
    <div class="form"><label for="nmin">Paste a list of names</label><textarea id="nmin" data-in="nmimport" spellcheck="false" autocomplete="off">${esc(nmImport)}</textarea></div>
    <button class="btn ghost" data-a="nmload">Load these names</button>
    <div class="form"><label for="namesfile">Or open a names file</label><input type="file" id="namesfile" accept=".txt,text/plain"></div>
    <button class="btn ghost" data-a="nmreset"${namesCount() ? "" : " disabled"}>${confirming === "nmreset" ? "Tap again to go back to the game's names" : "Go back to the game's own names"}</button>`;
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
// A file to save: the template as text
function downloadText(name, txt) {
  try {
    const url = URL.createObjectURL(new Blob([txt], { type: "text/plain" })), a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
    return true;
  } catch (e) { return false; }
}
// What loading a list says: how many lines it read, and how many it couldn't
function namesLoaded(r) {
  nmBad = r.bad;
  nmMsg = r.n ? `Loaded ${plural(r.n, "line")}.${r.bad.length ? ` ${plural(r.bad.length, "line")} couldn't be read: they're listed below.` : ""} Swaps and new rivalries take effect when the next season's schedule is made.`
    : r.bad.length ? `No names loaded. ${plural(r.bad.length, "line")} couldn't be read: they're listed below.` : "No names found. Each line looks like: school c12: Lakeshore State / Panthers / LSU";
  focusNext = { id: "nmmsg" };
}
function openNamesFile(file) {
  if (!file || !file.text || APP.screen !== "names") return;
  file.text().then(t => { namesLoaded(namesLoad(t)); save(); render(); }, () => { nmMsg = "That file couldn't be read."; focusNext = { id: "nmmsg" }; render(); });
}
function namesAct(a, ds) {
  const N = APP.nm = APP.nm || { tab: "col" };
  switch (a) {
    case "names": APP.namesBack = APP.screen === "names" ? APP.namesBack : APP.screen; APP.screen = "names"; nmMsg = ""; nmBad = []; nmTmpl = null; scrollTop(); return true;
    case "nmtab": if (NM_TABS.some(t => t[0] === ds.v)) { N.tab = ds.v; nmMsg = ""; nmBad = []; focusNext = { id: ds.v === "find" ? "nmsearch" : "nmhead" }; } return true;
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
    // The list and the template
    case "nmcopy": {
      const txt = namesText();
      clipText(txt, ok => { nmMsg = ok ? "Your names are copied." : "Select the text in the Your names box and copy it."; focusNext = { id: "nmmsg" }; render(); });
      return true;
    }
    case "nmtmpl": {
      const part = TEMPLATE_PARTS.some(x => x[0] === ds.v) ? ds.v : "all", txt = namesTemplate(part);
      if (!txt) return true;
      nmTmpl = { part, text: txt };
      clipText(txt, ok => { nmMsg = ok ? `The template is copied: ${plural(txt.split("\n").length, "line")}. It's also in the box under the buttons.` : "The template is in the box under the buttons. Select all of its text and copy it."; focusNext = { id: "nmmsg" }; render(); });
      return true;
    }
    case "nmtmplfile": {
      const txt = namesTemplate("all"), W = curWorld();
      if (!txt) return true;
      const ok = downloadText(`friday-to-sunday-template${W ? `-${W.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}` : ""}.txt`, txt);
      nmMsg = ok ? "The template should be downloading as a text file. Open it here when it's filled in." : "This browser couldn't save a file. Copy the template instead.";
      focusNext = { id: "nmmsg" }; return true;
    }
    case "nmload": { const r = namesLoad(nmImport); namesLoaded(r); if (r.n) { nmImport = ""; save(); } return true; }
    case "nmreset": if (!confirmed("nmreset")) return true; resetNames(); save(); nmMsg = "Back to the game's own names."; nmBad = []; focusNext = { id: "nmmsg" }; return true;
  }
  return false;
}
