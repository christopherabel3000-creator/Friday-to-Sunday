// Friday to Sunday: the screens for the season around the games (Milestone 13): polls, awards, the news,
// press conferences, the preseason scrimmage and the week's events.
"use strict";

const mList = (arr, ol) => `<${ol ? "ol" : "ul"} class="hlist">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</${ol ? "ol" : "ul"}>`;

/* ---------- Home: the press conference, the week's events, the scrimmage ---------- */
// What you just said and who reacted, shown in the panel with focus on it; the next question comes right
// after. After the last one it stays up as the wrap-up until your next tap anywhere else (act, ui.js).
let pcLast = null;
const PC_TITLES = { intro: "Your introductory press conference", title: "Championship press conference", po: "Postseason press conference", rival: "Rivalry press conference" };
function pressPanel() {
  const P = pressNow(), q = pressOpen(P), said = pcLast ? `<p id="pcsaid" tabindex="-1">${esc(`You: ${pcLast}`)}</p>` : "";
  if (!q) return pcLast ? `<section class="panel"><h3>Press conference</h3>${said}</section>` : "";
  const n = skipsLeft();
  return `<section class="panel"><h3>${PC_TITLES[P.kind] || "Press conference"}</h3>
    ${said}<p class="muted">${esc(`Question ${P.qs.indexOf(q) + 1} of ${P.qs.length}`)}</p>
    <p id="pcq" tabindex="-1">${esc(`${pressCorps()[q.r]}: "${q.q}"`)}</p>
    ${pressAnswers(q).map(([i, t]) => `<button class="btn ghost say" data-a="pcans" data-v="${i}">${esc(`"${t}"`)}</button>`).join("")}
    ${P.qs.some(x => x.a != null) ? "" : `<button class="btn ghost" data-a="pcskip">Skip the press conference (${n ? `${n} free` : "costs you with the reporters"})</button>`}</section>`;
}
// On your coach's page: the locker room's trust, the reporters, and the switch
function mediaPanel() {
  if (!CAREER) return "";
  const btn = `<button class="btn ghost" data-a="presstoggle" aria-pressed="${!CAREER.noPress}">Press conferences${CAREER.noPress ? ": off" : ": on"}</button>`;
  if (!SEASON || !SEASON.myId || !CAREER.job) return `<section class="panel"><h3>The locker room and the media</h3>${btn}</section>`;
  const t = Math.round(trustOf()), rel = prRead().rel;
  return `<section class="panel"><h3>The locker room and the media</h3>
    <p>${esc(`Locker room trust: ${t} out of 100. ${lockerWord(t)}`)}</p>
    ${CAREER.noPress ? "" : mList(pressCorps().map((nm, i) => `${nm} ${PR_KIND[i]}, and ${relWord(rel[i])}.`))}
    ${btn}</section>`;
}
// This week's homecoming or senior night, with the choice to start your seniors
function eventsPanel() {
  if (!hsSeason() || inCamp() || SEASON.phase !== "regular") return "";
  const n = SEASON.week, gm = myGameIn(n), ev = weekEvents(n);
  if (!gm || played(gm) || !ev.length) return "";
  const lines = [];
  if (ev.includes("Homecoming")) lines.push("Homecoming: a big crowd, a little more home edge, and the boosters are watching.");
  if (ev.includes("Senior night")) lines.push("Senior night: your seniors' last home game. The team plays fired up.");
  return `<section class="panel"><h3>${esc(andList(ev))}</h3>${lines.map(t => `<p>${esc(t)}</p>`).join("")}
    ${ev.includes("Senior night") ? `<button class="btn ghost" data-a="senstart" aria-pressed="${senStartOn()}">Start the seniors${senStartOn() ? ": on" : ""}</button><p class="muted">Every healthy senior starts at his positions for this game, for a little more fire.</p>` : ""}</section>`;
}
function scrimPanel() {
  const X = SEASON && SEASON.scrim && SEASON.scrim.y === SEASON.year ? SEASON.scrim : null;
  if (X) return `<section class="panel"><h3>The scrimmage</h3><p>${esc(`Against the ${nameOf(X.opp)}: ${X.us}-${X.them}. Nothing counts.${X.lines.length ? ` ${X.lines.map(capFirst).join(". ")}.` : ""}`)}</p></section>`;
  if (!scrimOpen()) return "";
  const oid = scrimOpponent();
  return oid ? `<section class="panel"><h3>Preseason scrimmage</h3><p>${esc(`One scrimmage before the season, against the ${nameOf(oid)}. The staffs call it, and nothing counts: no record, no stats, no injuries.`)}</p><button class="btn ghost" data-a="scrim">Play the scrimmage</button></section>` : "";
}

/* ---------- The news ---------- */
function newsPanel() {
  if (!SEASON || !SEASON.myId || SEASON.phase === "offseason") return "";
  const last = weeksDone(), pre = SEASON.phase === "preseason", feed = (SEASON.feed || []).filter(x => x.w === (pre ? 0 : last)), pv = previewLine();
  const lines = [pv].concat(pre ? predictions() : [], feed.map(x => x.t), last ? SEASON.news[last] || [] : []).filter(Boolean).slice(0, 5);
  if (!lines.length) return "";
  return `<section class="panel"><h3>News</h3>${mList(lines)}<button class="btn ghost" data-a="news">All the news</button></section>`;
}
function vNews() {
  const last = SEASON.phase === "offseason" || SEASON.phase === "over" ? 99 : weeksDone(), feed = SEASON.feed || [], pv = previewLine(), hot = hotSeat();
  const weeks = [];
  for (let n = Math.min(last, 30); n >= 0; n--) {
    const lines = (n ? [] : predictions()).concat(feed.filter(x => x.w === n).map(x => x.t), n ? SEASON.news[n] || [] : []);
    if (lines.length) weeks.push(`<section class="panel"><h3>${n ? esc(weekName(n)) : "Preseason"}</h3>${mList(lines)}</section>`);
  }
  return `
    <div class="masthead">
      <p class="eyebrow">${SEASON.year} · ${esc(reporter())}</p>
      <h2 data-focus tabindex="-1">The news</h2>
      <p class="muted">Your games and the stories around them, newest first.</p>
    </div>
    ${pv ? `<section class="panel"><h3>This week</h3><p>${esc(pv)}</p></section>` : ""}
    ${hot.length ? `<section class="panel"><h3>The hot seat</h3><p class="muted">The coaches whose jobs look shakiest.</p>${mList(hot, true)}</section>` : ""}
    ${weeks.join("") || `<section class="panel"><p>No news yet.</p></section>`}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Polls ---------- */
function vPolls() {
  const s = mySchool(), me = s.id, n = Math.min(weeksDone(), inPros() ? PRO_REG : SEASON.lvl === "col" ? COL_TITLE_WEEK : REGULAR_WEEKS), col = SEASON.lvl === "col";
  const list = (kind, k, ranked) => {
    const now = ranked || pollOf(kind, n), prev = n > 1 && !ranked ? pollOf(kind, n - 1) : null;
    return `<ol class="hlist">${now.slice(0, k).map((id, i) => { const p = prev ? prev.indexOf(id) + 1 : 0; return `<li${id === me ? ' class="me"' : ""}>${esc(`${nameOf(id)}, ${recText(lvRecord(id, n))}${p ? `, ${p === i + 1 ? "same as" : p > i + 1 ? "up from" : "down from"} ${p}` : ""}${id === me ? " (you)" : ""}`)}</li>`; }).join("")}</ol>`;
  };
  const mine = (kind, ranked) => { const r = (ranked || pollOf(kind, n)).indexOf(me) + 1; return r ? `You're No. ${r}.` : ""; };
  let body;
  if (col) {
    const dv = APP.topDiv && DIVS[APP.topDiv] ? APP.topDiv : divOf(s), ranks = colRanks(n), committee = n >= COMMITTEE_FROM ? Object.keys(SEASON.schools).filter(id => divOf(SEASON.schools[id]) === dv).sort((a, b) => ranks[a] - ranks[b]) : null;
    body = `<div style="display:grid;gap:6px" role="group" aria-label="Division"><span class="eyebrow" aria-hidden="true">Division</span><div class="seg">
        ${DIV_IDS.map(d => `<button data-a="topdiv" data-v="${d}" aria-pressed="${d === dv}">${DIVS[d].name}</button>`).join("")}</div></div>
      ${committee ? `<section class="panel"><h3>The playoff committee</h3><p class="muted">${esc(`The ranking that picks the playoff field. ${divOf(s) === dv ? mine("", committee) : ""}`)}</p>${list("", 25, committee)}</section>` : ""}
      <section class="panel"><h3>The writers' poll</h3><p class="muted">${esc(`Whom you beat matters most. ${divOf(s) === dv ? mine("writers") : ""}`)}</p>${list("writers", 25)}</section>
      <section class="panel"><h3>The coaches' poll</h3><p class="muted">${esc(`The record matters most. ${divOf(s) === dv ? mine("coaches") : ""}`)}</p>${list("coaches", 25)}</section>`;
  } else if (inPros()) body = `<section class="panel"><h3>Power rankings</h3><p class="muted">${esc(mine("writers"))}</p>${list("writers", 32)}</section>`;
  else body = `<section class="panel"><h3>Class ${SEASON.cls} top 10</h3><p class="muted">${esc(`The writers' poll. ${mine("writers")}`)}</p>${list("writers", 10)}</section>`;
  return `
    <div class="masthead">
      <p class="eyebrow">${SEASON.year} · ${n ? `Through ${weekName(n).toLowerCase()}` : "Preseason"}</p>
      <h2 data-focus tabindex="-1">${inPros() ? "Power rankings" : "Polls"}</h2>
      <p class="muted">${esc(n ? "From each team's record, whom it beat and by how much, with preseason talent counting less as the games come in." : "Before any games: by talent.")}</p>
    </div>
    ${body}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Awards ---------- */
function vAwards() {
  const H = histOf(SEASON), last = (H.aw || []).slice(-1)[0], as = H.as, n = weeksDone();
  let trophy = "";
  if (["regular", "playoffs", "over"].includes(SEASON.phase) && n >= WATCH_FROM && !(last && last.y === SEASON.year)) {
    const R = raceInfo(Math.min(n, 1)), fin = n >= R.end, l = awardRace(Math.min(n, R.end)).slice(0, fin ? 4 : 10);
    trophy = `<section class="panel"><h3>${esc(`${R.name}: ${fin ? "the finalists" : "the watch list"}`)}</h3><p class="muted">${esc(`${R.note} ${fin ? "The four finalists, from the regular season." : `The top ten through ${weekName(n)}, by rating, stats and team success.`}`)}</p>${mList(l.map(([id, nm, pos, line]) => `${nm}, ${posName(pos)}, ${nameOf(id)}${id === SEASON.myId ? " (yours)" : ""}${line ? `: ${line}` : ""}`))}</section>`;
  }
  const pick = ([pos, nm, id, , line]) => `${pos}: ${nm}, ${nameOf(id)}${id === SEASON.myId ? " (yours)" : ""}${line ? `. ${line}` : ""}`;
  return `
    <div class="masthead">
      <p class="eyebrow">${SEASON.year}</p>
      <h2 data-focus tabindex="-1">Awards</h2>
      <p class="muted">Players of the year, coaches of the year and the all-star teams, named after each season.</p>
    </div>
    ${trophy}
    ${last ? `<section class="panel"><h3>${last.y} awards</h3>${mList(last.l.map(a => `${awardName(a[0])}${a[0] === "poy:FBS" ? ` (${TROPHY})` : ""}: ${a[2]}${a[3] ? `, ${posName(a[3]).toLowerCase()}` : ""}, ${nameOf(a[1])}${a[5] ? " (yours)" : ""}`))}</section>` : ""}
    ${as ? as.teams.map(([nm, picks]) => `<section class="panel"><h3>${esc(`${as.y} ${nm}`)}</h3>${mList(picks.map(pick))}</section>`).join("") : ""}
    ${!last && !as ? `<section class="panel"><p>The first awards come after this season.</p></section>` : ""}
    <button class="btn ghost" data-a="back">Back</button>`;
}
// A player's honors, on his page
const playerAwardsHtml = p => (p.aw || []).length ? `<section class="panel"><h3>Honors</h3>${mList(p.aw.slice().reverse().map(([y, nm]) => `${y}: ${nm}`))}</section>` : "";

/* ---------- Actions ---------- */
function mediaAct(a, ds) {
  switch (a) {
    case "polls": case "awards": case "news": if (SEASON && SEASON.myId) { APP.screen = a; scrollTop(); } return true;
    // (focus on your reply reads it out, so it isn't announced as well)
    case "pcans": { const t = answerPress(ds.v); if (t) { pcLast = t; focusNext = { id: "pcsaid" }; } return true; }
    case "pcskip": { const t = skipPress(); if (t) announce(t); return true; }
    case "presstoggle": if (CAREER) { CAREER.noPress = !CAREER.noPress; if (CAREER.noPress && SEASON) SEASON.press = null; announce(CAREER.noPress ? "Press conferences are off. The locker room's trust settles back to the middle." : "Press conferences are on."); } return true;
    case "senstart": if (hsSeason()) { SEASON.senStart = senStartOn() ? null : SEASON.year; announce(senStartOn() ? "Your seniors will start on senior night." : "The usual lineup on senior night."); } return true;
    case "scrim": { const X = playScrimmage(); if (X) announce(`Scrimmage: ${X.us}-${X.them} against the ${nameOf(X.opp)}.`); return true; }
  }
  return false;
}

/* ---------- Milestone 14: recruit profiles, mock drafts, your players in the pros, the Hall of Fame ---------- */
function recProfileHtml(rec, p) {
  const P = recProfile(p), R = recRanks(rec, p), [lo, hi] = potRange(p), wks = p.pr ? Math.max(0, (SEASON.week || 1) - 1) : 0, gap = n => (n > 0 ? `No. ${n}` : "unranked");
  const lines = [`From ${P.town}${p.hs ? "" : `, ${P.state}`}. High school: ${P.school}. Class of ${rec.year}.`,
    `${inches(P.ht)}, ${P.wt} pounds. ${starText(p.st)}, overall ${Math.round(p.r)}.`,
    `${gap(R.nat)} nationally, ${gap(R.pos)} at ${posName(p.pos)}, ${gap(R.state)} in ${p.hs ? "your old state" : P.state}.`,
    `Potential: ${lo} to ${hi}, by your staff's estimate.${p.pr ? "" : " Put him on your board to learn more."}`,
    `Development: ${wks >= 3 ? `${DEV[P.dev][0]}.` : "your staff can't tell yet."}`,
    `${PERS[P.pers][0]}: he ${PERS[P.pers][1]}.`,
    `Academics ${P.acad}.${P.acad < ACAD_MIN ? " He may not qualify." : ""}`];
  return `<section class="panel"><h3>Profile</h3>${mList(lines)}</section>`;
}
function mocksHtml(D) {
  const m1 = mockDraft(SEASON, D, 1), m2 = D.cmb ? mockDraft(SEASON, D, 2) : [];
  if (!m1.length) return "";
  return `<details><summary>Mock drafts</summary><div class="statwrap">
    <h3 class="stathead">${D.cmb ? "After the workouts" : "After the season"}</h3>${mList(D.cmb ? m2 : m1)}
    ${D.cmb ? `<h3 class="stathead">After the season</h3>${mList(m1)}` : `<p class="muted">A second mock comes after the combine and pro days.</p>`}</div></details>`;
}
function vAlumni() {
  const list = alumniNow();
  return `
    <div class="masthead">
      <p class="eyebrow">Your career</p>
      <h2 data-focus tabindex="-1">Your players in the pros</h2>
      <p class="muted">Every player you coached, in high school or college, whom the pros drafted.</p>
    </div>
    <section class="panel">${list.length ? mList(list) : "<p>None of your players has been drafted yet.</p>"}</section>
    <button class="btn ghost" data-a="back">Back</button>`;
}
function vHof() {
  const W = proWorld(), H = ((W && W.hof) || []).slice().reverse(), years = [...new Set(H.map(x => x.y))];
  return `
    <div class="masthead">
      <p class="eyebrow">The pros</p>
      <h2 data-focus tabindex="-1">The Hall of Fame</h2>
      <p class="muted">Players with long, great careers, inducted the year after they retire, and the coaches with the greatest careers. Anyone you coached is marked.</p>
    </div>
    ${years.length ? years.map(y => `<section class="panel"><h3>The class of ${y}</h3>${mList(H.filter(x => x.y === y).map(x => `${x.name}, ${x.what}${x.you ? x.coach ? " (you)" : " (you coached him)" : ""}`))}</section>`).join("") : `<section class="panel"><p>Nobody has been inducted yet.</p></section>`}
    <button class="btn ghost" data-a="back">Back</button>`;
}
function scoutAct(a, ds) {
  switch (a) {
    case "staypitch": { const t = SEASON && SEASON.phase === "offseason" ? pitchStay(ds.v) : ""; if (t) announce(t); return true; }
    case "alumni": case "hof": if (CAREER) { APP.screen = a; scrollTop(); } return true;
  }
  return false;
}
