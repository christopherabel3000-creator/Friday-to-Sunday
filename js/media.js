// Friday to Sunday: the season around the games (Milestone 13). High school's game-week events and the
// preseason scrimmage, polls, all-star teams and the national player trophy, the news feed, and press
// conferences.
"use strict";

/* ---------- Game-week events (high school) ---------- */
// Homecoming: the home game against the school with the least tradition. Senior night: the last home
// game of the regular season. Both come from the schedule, so they never move.
const HC_EDGE = .03, SN_EDGE = .02, SN_START_EDGE = .01, RIVAL_MOT = .002, HC_BOOST = 2, RIVAL_XP = 15;
const hsSeason = () => !!(SEASON && SEASON.myId && !SEASON.lvl);
function homecomingWeek() {
  if (!hsSeason()) return 0;
  const me = SEASON.myId;
  let best = 0, low = 1e9;
  for (let n = 1; n <= REGULAR_WEEKS; n++) {
    const gm = myGameIn(n);
    if (!gm || gm.h !== me || gm.neutral) continue;
    const id = opponentIn(gm, me), s = SEASON.schools[id], v = (s.trad0 != null ? s.trad0 : s.trad || 50) * 100 + hashSeed(`${SEASON.year}:${id}`) % 97;
    if (v < low) { low = v; best = n; }
  }
  return best;
}
function seniorNightWeek() {
  if (!hsSeason()) return 0;
  let w = 0;
  for (let n = 1; n <= REGULAR_WEEKS; n++) { const gm = myGameIn(n); if (gm && gm.h === SEASON.myId && !gm.neutral) w = n; }
  return w;
}
// The week's events for your game: ["Homecoming", "Senior night"]
function weekEvents(n) {
  if (!hsSeason() || n > REGULAR_WEEKS) return [];
  return [n === homecomingWeek() ? "Homecoming" : "", n === seniorNightWeek() ? "Senior night" : ""].filter(Boolean);
}
// Starting your seniors on senior night (SEASON.senStart is the year you chose it)
const senStartOn = () => !!(SEASON && SEASON.senStart === SEASON.year);
// Called as your game starts (season.js startMyGame): each team's edge for the game (S.teams[i].ev,
// added on every snap by engine.js execEdge)
function weekEdges(gm) {
  if (!S || !S.teams || !SEASON || !SEASON.myId) return;
  const me = S.teams.findIndex(t => t.id === SEASON.myId), n = SEASON.week, ev = [0, 0], evs = weekEvents(n);
  if (me < 0) return;
  if (evs.includes("Homecoming") && gm.h === SEASON.myId) ev[me] += HC_EDGE;
  if (evs.includes("Senior night")) {
    ev[me] += SN_EDGE;
    if (senStartOn()) {
      ev[me] += SN_START_EDGE;
      const t = S.teams[me], seniors = new Set(t.players.filter(p => p.yr === 12 && !p.inj).map(p => p.id));
      for (const pos in t.depth) { const l = t.depth[pos] || []; t.depth[pos] = l.filter(id => seniors.has(id)).concat(l.filter(id => !seniors.has(id))); }
      t.dver = (t.dver || 0) + 1;
    }
  }
  // Rivalry week: each side plays to its own coach's Motivation
  if (rvTag(gm)) S.teams.forEach((t, i) => { ev[i] += (((t.coach && t.coach.mot) || 42) - 42) * RIVAL_MOT; });
  // Big-game coach (rivalries and the playoffs), Culture builder (your third season on), and in college
  // your stadium's crowd (Milestone 15: life15.js)
  const big = rvTag(gm) || gm.po || gm.post || (typeof isPlayoffWeek === "function" && !SEASON.lvl && isPlayoffWeek(n));
  S.teams.forEach((t, i) => { if (big && coachHas(t.coach, "big")) ev[i] += .04; });
  if (coachHas(CAREER.coach, "cult") && (myJob() || {}).ten >= 2) ev[me] += .02;
  if (gm.h === SEASON.myId && !gm.neutral) ev[me] += crowdEdge(mySchool());
  // A promise at last week's press conference fires your team up
  if (SEASON.promise && SEASON.promise.w === n) ev[me] += PC_EDGE;
  S.teams.forEach((t, i) => { t.ev = Math.round(ev[i] * 1000) / 1000; });
}

/* ---------- The preseason scrimmage (high school) ---------- */
// One, in the last week of camp, against a school from another district in your class. It's played on
// the full engine by the two staffs, and nothing counts: no record, no stats, no injuries.
function scrimOpen() { return hsSeason() && inCamp() && SEASON.camp >= SEASON.pre && !(SEASON.scrim && SEASON.scrim.y === SEASON.year); }
function scrimOpponent() {
  const me = SEASON.myId, mine = new Set([me]);
  for (let n = 1; n <= REGULAR_WEEKS; n++) { const gm = myGameIn(n); if (gm) mine.add(opponentIn(gm, me)); }
  const ids = Object.keys(SEASON.schools).filter(id => SEASON.schools[id].cls === SEASON.cls && !mine.has(id) && districtOf(id) !== SEASON.district);
  if (!ids.length) return null;
  return ids[hashSeed(`${SEASON.seed}:${SEASON.year}:scrim`) % ids.length];
}
function playScrimmage() {
  if (!scrimOpen()) return null;
  const oid = scrimOpponent();
  if (!oid) return null;
  const keep = S;
  let out = null;
  try {
    initGame({ level: "hs", cpu: [true, true] }, [mySchool(), seasonSchool(oid)]);
    simToEnd();
    const [a, b] = [S.teams[0].score, S.teams[1].score];
    out = { y: SEASON.year, opp: oid, us: a, them: b, lines: starLines(S.teams[0], 3) };
  } finally { S = keep; }
  SEASON.scrim = out;
  return out;
}
// The best games in a team's box score: "Hill: 9 of 14 passing for 131 yards, 2 touchdowns"
function starLines(t, n) {
  const score = st => (st.py || 0) / 25 + (st.ry || 0) / 10 + (st.rcy || 0) / 10 + 6 * ((st.ptd || 0) + (st.rtd || 0) + (st.rctd || 0)) + (st.tk || 0) + 3 * (st.sck || 0) + 4 * (st.int || 0);
  return t.players.map(p => [p, S.ps[p.id]]).filter(([, st]) => st && score(st) > 0).sort((a, b) => score(b[1]) - score(a[1])).slice(0, n)
    .map(([p, st]) => `${p.last}: ${playerGameLine(st).replace(/<\/?p>/g, "").replace(/\.$/, "").toLowerCase()}`);
}

/* ---------- Polls ---------- */
// From each team's results and schedule (cworld.js colPower, which works for every level): the
// writers' poll leans on whom you beat, the coaches' poll on the record. College adds the playoff
// committee's ranking from week 10, which is the ranking that picks the playoff field.
const POLL_REC = 1.2, COMMITTEE_FROM = 10;
const lvRecord = (id, upTo) => SEASON.lvl === "col" ? colRecord(id, upTo) : inPros() ? proRecord(id, upTo) : recordOf(id, upTo);
function pollIds() {
  const me = mySchool();
  if (SEASON.lvl === "col") { const dv = APP.topDiv && DIVS[APP.topDiv] ? APP.topDiv : divOf(me); return Object.keys(SEASON.schools).filter(id => divOf(SEASON.schools[id]) === dv); }
  if (inPros()) return Object.keys(SEASON.schools);
  return Object.keys(SEASON.schools).filter(id => SEASON.schools[id].cls === SEASON.cls);
}
const POLL_CACHE = new Map();
function pollOf(kind, upTo) {
  const ids = pollIds(), key = `${SEASON.seed}:${SEASON.year}:${kind}:${upTo}:${ids.length}:${ids[0]}`;
  if (POLL_CACHE.has(key)) return POLL_CACHE.get(key);
  const pw = colPower(upTo), sc = {};
  ids.forEach(id => { const r = lvRecord(id, upTo); sc[id] = pw[id] + (kind === "coaches" ? POLL_REC * ((r.w || 0) - (r.l || 0)) : 0); });
  const out = ids.sort((a, b) => sc[b] - sc[a]);
  if (POLL_CACHE.size > 60) POLL_CACHE.clear();
  POLL_CACHE.set(key, out);
  return out;
}

/* ---------- All-star teams, the national player trophy, coach of the year ---------- */
const TROPHY = "the Founders Trophy";
const AT_SLOTS = [["QB", 1], ["RB", 1], ["WR", 2], ["TE", 1], ["OL", 5], ["DL", 4], ["LB", 3], ["CB", 2], ["S", 2], ["K", 1], ["P", 1]];
function pickTeam(cands, W) {
  const out = [], used = new Set(), st = c => (W ? AW_STAT * statScore(c[1].pos, playerSeason(W, c[0].id, c[1].id)) : 0);
  AT_SLOTS.forEach(([pos, n]) => {
    cands.filter(c => c[1].pos === pos && !used.has(c[1].id)).map(c => [c, ovr(c[1], pos) + AW_TEAM * teamScoreOf(c[2] || {}) + st(c)]).sort((a, b) => b[1] - a[1]).slice(0, n)
      .forEach(([c]) => { used.add(c[1].id); const line = W ? seasonLine(playerSeason(W, c[0].id, c[1].id)) : ""; out.push(line ? [pos, fullName(c[1]), c[0].id, c[1].id, line] : [pos, fullName(c[1]), c[0].id, c[1].id]); });
  });
  return out;
}
// At the season's end (hist.js histPut): your level's all-star teams, kept with the season (W.allStar),
// and each of your players' honors on his record (p.aw)
function allStarTeams(W, lv, res) {
  if (!W.myId || !W.schools[W.myId]) return;
  const roster = s => (isFull(s) ? s.players : isPro(s.cls) ? proRoster(s).players : rosterAt(s, W.year).players);
  const cands = ids => ids.filter(id => W.schools[id]).flatMap(id => roster(W.schools[id]).map(p => [W.schools[id], p, res[id] || {}]));
  const byTeam = list => list.slice().sort((a, b) => teamScoreOf(res[b] || {}) - teamScoreOf(res[a] || {}));
  const me = W.schools[W.myId], teams = [];
  if (lv === "hs") {
    const d = W.districts && W.districts[W.district - 1];
    if (d) teams.push([`All-District ${W.district}`, pickTeam(cands(d.ids), W)]);
    teams.push([`All-State, Class ${W.cls}`, pickTeam(cands(byTeam(Object.keys(res).filter(id => W.schools[id] && W.schools[id].cls === W.cls)).slice(0, 16)), W)]);
  } else if (lv === "col") {
    if (me.conf) { const c = W.confs.find(x => x.id === me.conf); if (c) teams.push([`All-${c.name}`, pickTeam(cands(c.ids), W)]); }
    const ranks = colRanks(COL_LAST), dv = divOf(me), top = Object.keys(W.schools).filter(id => divOf(W.schools[id]) === dv).sort((a, b) => ranks[a] - ranks[b]).slice(0, 25);
    teams.push([`${DIVS[dv].name} All-Americans`, pickTeam(cands(top), W)]);
  } else if (lv === "pro") teams.push(["All-Pro", pickTeam(cands(Object.keys(res)), W)]);
  histOf(W).as = { y: W.year, teams };
  if (!isFull(me)) return;
  const mine = new Map(me.players.map(p => [p.id, p]));
  teams.forEach(([nm, picks]) => picks.forEach(x => { const p = mine.get(x[3]); if (p) (p.aw = p.aw || []).push([W.year, nm]); }));
}
// Your players' individual awards (from the season's awards list, by name) and your coach's
function noteAwards(W, aw) {
  const me = W.schools[W.myId];
  if (!me || !isFull(me)) return;
  aw.forEach(a => {
    if (a[1] !== W.myId) return;
    if (a[3]) { const p = me.players.find(q => fullName(q) === a[2] && q.pos === a[3]); if (p) (p.aw = p.aw || []).push([W.year, awardName(a[0])]); }
    else if (a[5] && typeof giveXP === "function") { giveXP(COY_XP, "coy", W.week); bumpRep(COY_REP); }
  });
}
const COY_XP = 100, COY_REP = 2;
function bumpRep(d) {
  if (!CAREER) return;
  if (inPros()) CAREER.prep = clamp((CAREER.prep || 0) + d, 0, 100);
  else if (SEASON && SEASON.lvl === "col") CAREER.crep = clamp((CAREER.crep || 0) + d, 0, 100);
  else CAREER.rep = clamp((CAREER.rep || 0) + d, 0, 100);
}
// The award races (Dec 2026, from the national player trophy of Milestone 13): a watch list of ten
// from week 5, with each player's season so far, and the finalists once the regular season is over.
// High school: your class's Player of the Year; college: your division's (the Founders Trophy in the
// FBS); the pros: Most Valuable Player. Each one goes to the season's winner (hist.js histAwards).
const WATCH_FROM = 5, WATCH_CACHE = new Map();
// The race's name, the weeks it covers, and its candidate teams so far: [[team id, record]]
function raceInfo(n) {
  const W = SEASON, me = W.schools[W.myId];
  if (W.lvl === "col") {
    const dv = divOf(me), ranks = colRanks(n), ids = Object.keys(W.schools).filter(id => divOf(W.schools[id]) === dv).sort((a, b) => ranks[a] - ranks[b]).slice(0, 8);
    return { name: dv === "FBS" ? capFirst(TROPHY) : `${DIVS[dv].name} Player of the Year`, note: `The best player in the ${DIVS[dv].name}, named after the postseason.`, end: COL_TITLE_WEEK, teams: ids.map(id => [id, colRecord(id, n)]) };
  }
  if (W.lvl === "pro") {
    const ids = Object.keys(W.schools).map(id => [id, proRecord(id, n)]).sort((a, b) => teamScoreOf(b[1]) - teamScoreOf(a[1])).slice(0, 10);
    return { name: "Most Valuable Player", note: `The most valuable player in ${PRO_LEAGUE}, named after the season.`, end: PRO_REG, teams: ids };
  }
  const ids = W.districts.flatMap(d => d.ids).map(id => [id, recordOf(id, n)]).sort((a, b) => teamScoreOf(b[1]) - teamScoreOf(a[1])).slice(0, 8);
  return { name: `Class ${W.cls} Player of the Year`, note: `The best player in Class ${W.cls}, named after the state championship.`, end: REGULAR_WEEKS, teams: ids };
}
// The race through week n: [[team id, name, position, season line]], best first
function awardRace(n) {
  const key = `${SEASON.seed}:${SEASON.year}:${n}:${Object.keys(SEASON.boxes || {}).length}`;
  if (WATCH_CACHE.has(key)) return WATCH_CACHE.get(key);
  const R = raceInfo(n), list = [];
  R.teams.forEach(([id, r]) => {
    const s = seasonSchool(id), tot = teamSeason(SEASON, id);
    s.players.forEach(p => {
      if (!AW_POS[p.pos] || ["K", "P", "OL"].includes(p.pos)) return;
      const st = tot[p.id];
      list.push([id, fullName(p), p.pos, ovr(p, p.pos) * AW_POS[p.pos] + AW_TEAM * teamScoreOf(r) + AW_STAT * statScore(p.pos, st), seasonLine(st)]);
    });
  });
  // (no more than three at a position, so it isn't all running backs)
  const per = {}, l = list.sort((a, b) => b[3] - a[3]).filter(x => (per[x[2]] = (per[x[2]] || 0) + 1) <= 3).slice(0, 10).map(x => [x[0], x[1], x[2], x[4]]);
  if (WATCH_CACHE.size > 40) WATCH_CACHE.clear();
  WATCH_CACHE.set(key, l);
  return l;
}
// (the college trophy's list, as before)
const trophyList = n => (SEASON.lvl === "col" ? awardRace(n) : []);

/* ---------- The news feed ---------- */
// SEASON.feed: [{ w, t }], your own stories (week 0 is the preseason). The rest of the week's news is
// SEASON.news (season.js writeNews and the like).
const PAPERS = ["Gazette", "Herald", "Courier", "Ledger", "Press", "Tribune"];
function reporter() {
  if (SEASON.lvl === "col" || inPros()) return "National writers";
  const s = mySchool();
  return `The ${s.town} ${PAPERS[hashSeed(s.id + s.town) % PAPERS.length]}`;
}
const FEED_MAX = 30;
const feedAdd = (w, t) => { (SEASON.feed = SEASON.feed || []).push({ w, t }); if (SEASON.feed.length > FEED_MAX) SEASON.feed.splice(0, SEASON.feed.length - FEED_MAX); };
// Preseason predictions, from talent: worked out when they're read, never stored
function predictions() {
  if (!SEASON || !SEASON.myId || !SEASON.schools[SEASON.myId]) return [];
  const me = mySchool(), best = ids => ids.slice().sort((a, b) => (SEASON.schools[b].rating.off + SEASON.schools[b].rating.def) - (SEASON.schools[a].rating.off + SEASON.schools[a].rating.def));
  const lines = [];
  if (SEASON.lvl === "col") {
    if (me.conf) { const c = SEASON.confs.find(x => x.id === me.conf); if (c) { const o = best(c.ids); lines.push(`Picked to win the ${c.name}: the ${nameOf(o[0])}. You're picked ${ordWord(o.indexOf(me.id))}.`); } }
    lines.push(`Preseason top four in the ${DIVS[divOf(me)].name}: ${andList(pollOf("writers", 0).slice(0, 4).map(nameOf))}.`);
  } else if (inPros()) {
    const d = SEASON.confs.find(x => x.id === me.conf);
    if (d) { const o = best(d.ids); lines.push(`Picked to win the ${d.name}: the ${nameOf(o[0])}. You're picked ${ordWord(o.indexOf(me.id))}.`); }
  } else {
    const o = best(SEASON.districts[SEASON.district - 1].ids);
    lines.push(`Picked to win District ${SEASON.district}: the ${nameOf(o[0])}. You're picked ${ordWord(o.indexOf(me.id))}.`);
    lines.push(`Class ${SEASON.cls} favorites: ${andList(pollOf("writers", 0).slice(0, 3).map(nameOf))}.`);
  }
  return lines.map(t => `${reporter()}: ${t}`);
}
// This week's preview of your game
function previewLine() {
  if (!SEASON || !SEASON.myId || inCamp() || !["regular", "playoffs"].includes(SEASON.phase)) return "";
  const gm = myGameIn(SEASON.week), me = SEASON.myId;
  if (!gm || played(gm)) return "";
  const ev = weekEvents(SEASON.week), rv = rvTag(gm), opp = opponentIn(gm, me);
  return `${reporter()}: ${matchupText(gm)}${ev.length ? `, ${andList(ev).toLowerCase()}` : ""}${rv ? `, ${rv.replace(/^Rivalry: /, "the rivalry game for ")}` : ""}. The ${SEASON.schools[opp].mascot} are ${recText(lvRecord(opp, weeksDone()))}. ${paperLine(gm)}`;
}
// After your game (season.js recordMyGame): the recap, homecoming, the rivalry, the press conference
function afterMyGame(gm, me) {
  const n = SEASON.week, id = SEASON.myId, won = winnerOf(gm) === id, s = mySchool(), stars = starLines(S.teams[me], 2);
  feedAdd(n, `${reporter()}: ${resultText(gm, id)}.${stars.length ? ` ${stars.map(capFirst).join(". ")}.` : ""}`);
  if (weekEvents(n).includes("Homecoming") && gm.h === id && won && s.bst != null) { s.bst = clamp(boostersOf(s) + HC_BOOST, 0, 100); feedAdd(n, "A homecoming win: the boosters are happier."); }
  if (rvTag(gm) && won) giveXP(RIVAL_XP, "rival", n);
  // A college home game's crowd (Milestone 15: life15.js)
  const crowd = typeof homeCrowd === "function" ? homeCrowd(gm) : null;
  if (crowd) feedAdd(n, `The crowd: ${crowd.toLocaleString("en-US")}, in a stadium that holds ${stdOf(s).cap.toLocaleString("en-US")}.`);
  // Last week's promise comes due
  const P = SEASON.promise;
  if (P && P.w === n) {
    const J = myJob();
    if (won) { if (s.bst != null) s.bst = clamp(boostersOf(s) + 1.5, 0, 100); if (J) J.sec = clamp((J.sec || 0) + 1, 0, 100); feedAdd(n, "You promised a win, and delivered."); }
    else { if (s.bst != null) s.bst = clamp(boostersOf(s) - 2, 0, 100); if (J) J.sec = clamp((J.sec || 0) - 1.5, 0, 100); feedAdd(n, "You promised a win, and didn't deliver. The boosters noticed."); }
    SEASON.promise = null;
  }
  newPresser(gm, won);
}
// The hot seat (college and the pros, from week 6): the computer coaches whose jobs look shakiest
function hotSeat() {
  if (!SEASON || !(SEASON.lvl === "col" || inPros()) || weeksDone() < 6 || !["regular", "playoffs"].includes(SEASON.phase)) return [];
  const n = Math.min(weeksDone(), inPros() ? PRO_REG : COL_REG), total = inPros() ? 17 : 12, me = mySchool();
  const ids = Object.keys(SEASON.schools).filter(id => { const s = SEASON.schools[id]; return id !== me.id && s.coach && (inPros() || divOf(s) === divOf(me)); });
  const exp = id => { const e = SEASON.exp && SEASON.exp[id]; return e ? e.w * n / total : n / 2; };
  return ids.map(id => [id, ((SEASON.schools[id].coach.job || {}).sec || 60) + 8 * (lvRecord(id, n).w - exp(id))]).sort((a, b) => a[1] - b[1]).slice(0, 5)
    .map(([id]) => `Coach ${coachName(SEASON.schools[id].coach)}, ${nameOf(id)} (${recText(lvRecord(id, n))})`);
}

/* ---------- Press conferences ---------- */
// After each of your games, and at a new job's first camp: two questions, three answers each. The
// effects are small and short: a promised win fires the team up for the next game (and pays off or
// costs you with the boosters and the boss), humility after a loss calms the boosters a little.
// SEASON.press: { w, kind, qs: [{ q, a }] }. CAREER.noPress turns them off.
const PC_EDGE = .02;
const PC_QS = {
  win: ["Big win today. Is this team for real?", "Who stood out for you?"],
  loss: ["Tough loss. What went wrong?", "Are you worried about where this season is headed?"],
  rwin: ["What does beating your rival mean to this town?", "Was this the biggest win of the year?"],
  rloss: ["How does it feel to lose the rivalry game?", "What do you say to the fans?"],
  intro: ["What do you bring to this program?", "What should the fans expect this year?"]
};
const PC_TONES = [["bold", "Confident"], ["humble", "Humble"], ["deflect", "Deflect"]];
const PC_SAY = {
  bold: { win: "We're just getting started. We win next week too.", loss: "We'll bounce back. Mark it down: we win next week.", intro: "We're going to win, and win right away." },
  humble: { win: "Credit to our players. We've got a lot of work to do.", loss: "That's on me. We'll get better.", intro: "I'm here to work and to learn this place first." },
  deflect: { win: "We're focused on the next practice.", loss: "We'll watch the film and move on.", intro: "We'll see in the fall." }
};
const pcKind = k => k === "intro" ? "intro" : /win$/.test(k) ? "win" : "loss";
function newPresser(gm, won) {
  if (!CAREER || CAREER.noPress) return;
  const kind = rvTag(gm) ? (won ? "rwin" : "rloss") : won ? "win" : "loss";
  SEASON.press = { w: SEASON.week, kind, qs: PC_QS[kind].map(q => ({ q, a: null })) };
}
// A new job's introductory press conference, in its first camp (CAREER.pcAt: the school it was for).
// It's offered without being stored, and kept only once you answer it.
function introPending() {
  if (!CAREER || CAREER.noPress || !SEASON || !SEASON.myId || SEASON.phase !== "preseason" || CAREER.pcAt === SEASON.myId || SEASON.press) return null;
  return { w: 0, kind: "intro", qs: PC_QS.intro.map(q => ({ q, a: null })) };
}
const pressNow = () => (SEASON && SEASON.press) || introPending();
// The next week you play (for a promise)
function nextGameWeek() {
  const last = inPros() ? PRO_LAST : SEASON.lvl === "col" ? COL_LAST : LAST_WEEK;
  for (let n = Math.max(1, SEASON.week); n <= last; n++) { const gm = myGameIn(n); if (gm && !played(gm)) return n; }
  return 0;
}
// Answering the open question. Returns what to read out.
function answerPress(tone) {
  if (SEASON && !SEASON.press && introPending()) { SEASON.press = introPending(); CAREER.pcAt = SEASON.myId; }
  const P = SEASON && SEASON.press, q = P && P.qs.find(x => !x.a);
  if (!q || !PC_SAY[tone]) return "";
  q.a = tone;
  const k = pcKind(P.kind), s = mySchool(), J = myJob();
  let fx = "";
  if (tone === "bold" && !SEASON.promise) {
    const w = P.kind === "intro" ? 1 : nextGameWeek();
    if (w) { SEASON.promise = { w }; fx = " Your team will play fired up. Now you have to win."; }
  } else if (tone === "humble") {
    if (k === "loss" && s.bst != null) { s.bst = clamp(boostersOf(s) + .5, 0, 100); fx = " The boosters liked that."; }
    else if (k === "intro" && s.bst != null) { s.bst = clamp(boostersOf(s) + 1, 0, 100); fx = " The boosters liked that."; }
    else if (k === "win" && J) { J.sec = clamp((J.sec || 0) + .5, 0, 100); }
  }
  const done = P.qs.every(x => x.a);
  if (done) SEASON.press = null;
  return `"${PC_SAY[tone][k]}"${fx}${done ? " That's the press conference." : ""}`;
}

/* ---------- Spring practice in high school ---------- */
const HS_SPRING_WEEKS = 3;
