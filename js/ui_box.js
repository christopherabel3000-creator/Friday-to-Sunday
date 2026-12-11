// Friday to Sunday: the box score of any game, stat leaders and the award races (Dec 2026). The numbers
// come from boxgen.js.
"use strict";

/* ---------- Games as links ---------- */
// A played game in a list, as a button to its box score (wk: its week, when it isn't on the schedule)
function gameLi(gm, text, cls, wk) {
  const c = cls ? ` class="${cls}"` : "";
  if (!gm || !played(gm) || !SEASON) return `<li${c}>${esc(text)}</li>`;
  const w = wk || gameWeek(SEASON, gm);
  if (!w) return `<li${c}>${esc(text)}</li>`;
  return `<li${c}><button class="rowbtn" data-a="gbox" data-v="${w}|${gm.h}|${gm.a}">${esc(text)}</button></li>`;
}
// A list of played games, each a link: [[game, text], ...]
const gameList = (rows, me) => `<ul class="hlist">${rows.map(([gm, t, wk]) => gameLi(gm, t, me && gameHas(gm, me) ? "me" : "", wk)).join("")}</ul>`;
// A played game's text with its best player on each side: "...; Hill: 212 passing yards, 3 touchdowns"
function withStars(gm, text, wk) {
  if (!gm || !played(gm)) return text;
  const B = gameBox(SEASON, gm, wk || gameWeek(SEASON, gm));
  if (!B) return text;
  const stars = [gm.a, gm.h].map(id => topPerformer(SEASON, B, id)).filter(Boolean);
  return stars.length ? `${text}. Top players: ${stars.join("; ")}` : text;
}

/* ---------- The box score ---------- */
function vGameBox() {
  const X = APP.gbox || {}, W = SEASON, gm = W ? findGame(W, X.wk, X.h, X.a) : null, B = gm ? gameBox(W, gm, X.wk) : null;
  if (!B) return `<div class="masthead"><h2 data-focus tabindex="-1">Box score</h2><p class="muted">This game's box score isn't here anymore.</p></div><button class="btn" data-a="back">Back</button>`;
  const tms = [B.teams.find(t => t.id === gm.a), B.teams.find(t => t.id === gm.h)], sch = id => W.schools[id];
  const abbr = id => sch(id).abbr || nameOf(id);
  const rows = [["Total yards", "yds"], ["Rushing", "rush"], ["Passing", "pass"], ["First downs", "fd"], ["Third downs", "d3"], ["Turnovers", "to"], ["Penalties", "pen"], ["Plays", "plays"]];
  const cell = (st, k) => k === "pen" ? `${st.pen || 0}-${st.penYds || 0}` : k === "d3" ? `${st.d3c || 0} of ${st.d3 || 0}` : (st[k] || 0);
  const what = gm.bowl || (gm.paper ? `Class ${gm.paper} ${gm.po ? PLAYOFF_ROUNDS[gm.po - 1] : `week ${X.wk}`}` : weekName(X.wk));
  const stars = tms.map(t => topPerformer(W, B, t.id)).filter(Boolean);
  const players = t => Object.keys(t.ps).map(pid => [boxWho(W, t, pid), t.ps[pid]]).filter(([p]) => p);
  return `
    <div class="masthead">
      <p class="eyebrow">${esc(`${what}${gm.ot ? ", overtime" : ""}`)}</p>
      <h2 data-focus tabindex="-1">${esc(`${nameOf(gm.a)} ${gm.as}, ${nameOf(gm.h)} ${gm.hs}`)}</h2>
      ${stars.length ? `<p class="muted">${esc(`Top players: ${stars.join("; ")}.`)}</p>` : ""}
    </div>
    <section class="panel"><h3>Team stats</h3><div class="tablewrap"><table aria-label="Team stats">
      <thead><tr><td></td><th scope="col">${esc(abbr(gm.a))}</th><th scope="col">${esc(abbr(gm.h))}</th></tr></thead>
      <tbody>${rows.map(([l, k]) => `<tr><th scope="row">${l}</th><td>${cell(tms[0].st, k)}</td><td>${cell(tms[1].st, k)}</td></tr>`).join("")}</tbody></table></div></section>
    ${tms.map(t => `<section class="panel">${playerTablesHtml(nameOf(t.id), sch(t.id).color, players(t))}</section>`).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Stat leaders ---------- */
// The groups to rank: high school, your district and your class; college, your conference and your
// division; the pros, your division and the league
function leadGroups() {
  const W = SEASON, me = W.schools[W.myId], out = [];
  if (W.lvl === "col") {
    if (me.conf) { const c = W.confs.find(x => x.id === me.conf); if (c) out.push(["conf", c.name, c.ids]); }
    const dv = divOf(me); out.push(["div", DIVS[dv].name, Object.keys(W.schools).filter(id => divOf(W.schools[id]) === dv)]);
  } else if (W.lvl === "pro") {
    const d = W.confs.find(x => x.id === me.conf); if (d) out.push(["conf", d.name, d.ids]);
    out.push(["all", capFirst(PRO_LEAGUE), Object.keys(W.schools)]);
  } else {
    const d = W.districts[W.district - 1]; if (d) out.push(["dist", `District ${W.district}`, d.ids]);
    out.push(["class", `Class ${W.cls}`, W.districts.flatMap(x => x.ids)]);
  }
  return out;
}
const LEAD_CACHE = new Map();
function vLeaders() {
  const G = leadGroups(), k = G.some(g => g[0] === APP.leadGrp) ? APP.leadGrp : G[0][0], grp = G.find(g => g[0] === k), W = SEASON;
  const key = `${W.seed}:${W.year}:${W.week}:${W.phase}:${k}:${Object.keys(W.boxes || {}).length}`;
  if (!LEAD_CACHE.has(key)) { LEAD_CACHE.clear(); LEAD_CACHE.set(key, statLeaders(W, grp[2], 10)); }
  const L = LEAD_CACHE.get(key), me = W.myId;
  const seg = `<div style="display:grid;gap:6px" role="group" aria-label="Leaders in"><span class="eyebrow" aria-hidden="true">Leaders in</span><div class="seg">${G.map(([v, nm]) => `<button data-a="leadgrp" data-v="${v}" aria-pressed="${v === k}">${esc(nm)}</button>`).join("")}</div></div>`;
  const any = LEAD_CATS.some(([c]) => L[c].length);
  return `
    <div class="masthead">
      <p class="eyebrow">${W.year} season</p>
      <h2 data-focus tabindex="-1">Stat leaders</h2>
      <p class="muted">${esc(`The top 10 in ${grp[1]}, every game counted.`)}</p>
    </div>
    ${seg}
    <h3 id="leadhead" tabindex="-1" class="sr-only">${esc(grp[1])}</h3>
    ${any ? LEAD_CATS.filter(([c]) => L[c].length).map(([c, nm]) => `<section class="panel"><h3>${nm}</h3><ol class="hlist">${L[c].map(([v, id, , who, pos]) => `<li${id === me ? ' class="me"' : ""}>${esc(`${who}, ${posName(pos)}, ${nameOf(id)}${id === me ? " (yours)" : ""}: ${numText(v)}`)}</li>`).join("")}</ol></section>`).join("") : `<section class="panel"><p>No games played yet.</p></section>`}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Actions ---------- */
function boxAct(a, ds) {
  switch (a) {
    case "gbox": {
      const [wk, h, a2] = String(ds.v || "").split("|");
      if (!SEASON || !findGame(SEASON, +wk, h, a2)) return true;
      if (APP.screen !== "gbox") APP.gboxBack = { s: APP.screen, v: APP.view ? clone(APP.view) : null };
      APP.gbox = { wk: +wk, h, a: a2 }; APP.screen = "gbox"; scrollTop(); return true;
    }
    case "leaders": if (SEASON && SEASON.myId) { if (APP.screen !== "leaders") APP.leadBack = APP.screen; APP.screen = "leaders"; scrollTop(); } return true;
    case "leadgrp": APP.leadGrp = ds.v; focusNext = { id: "leadhead" }; return true;
  }
  return false;
}
