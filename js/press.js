// Friday to Sunday: press conferences (Milestone 17). Three reporters at each job ask about what really
// happened (the questions are in pressq.js). An answer moves the locker room's trust, the boosters, your
// boss and the reporter who asked, and what you say can come back later.
"use strict";

// SEASON.press: { w, kind, big, qs: [{ id, r, h, q, as: [[words, effects, rating needed]], a }] }: the open
//   press conference, its questions already in words. CAREER.noPress turns them off.
// SEASON.pq: { question id: the week it was asked }. SEASON.said: what you've said, [{ k, w, id, nm }].
// SEASON.promise: { w }, a win promised in week w. SEASON.vow: { g, w, need }, two wins in three games.
// SEASON.pskip: the times you've skipped. SEASON.pmv: { b, j }: how far talking has moved the boosters and
//   your job security this season. CAREER.med: answers toward your next point of Media.
// CAREER.job.pr: { y: the year you started, t: the locker room's trust, rel: [each reporter] }
const PC_EDGE = .02;
const TRUST_START = 50, TRUST_EDGE = .02, TRUST_LEAVE = .2, TRUST_WIN = 1.5, TRUST_LOSS = 1.3, TRUST_BIG = .7, TRUST_BACK = .08;
const PR_CAP = 5, PR_SKIPS = 2, REL_MAX = 10, REL_GOOD = 4;
const PR_FIRST = ["Alana", "Bridget", "Camille", "Corey", "Dana", "Desmond", "Elena", "Erin", "Felix", "Gwen", "Isaac", "Jordan", "Kendra", "Leo", "Marcus", "Mina", "Nate", "Priya",
  "Quinn", "Rafael", "Renee", "Sam", "Teresa", "Tobias", "Vince", "Wendy"];
const PR_KIND = ["asks about the players and the fans", "asks the hard questions", "asks about the numbers"];
const NUM_WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const numWords = (n, cap) => { const t = NUM_WORDS[n] || String(n); return cap ? capFirst(t) : t; };

/* ---------- The locker room and the reporters ---------- */
// Read without being stored, so drawing a screen never changes a save
const prRead = () => (CAREER && CAREER.job && CAREER.job.pr) || { y: SEASON ? SEASON.year : 0, t: TRUST_START, rel: [0, 0, 0] };
function prOf() { const J = myJob(); return J.pr || (J.pr = { y: SEASON.year, t: TRUST_START, rel: [0, 0, 0] }); }
const trustOf = () => prRead().t;
const lockerWord = t => t >= 80 ? "They'd run through a wall for you." : t >= 60 ? "They believe in you." : t >= 40 ? "They're with you, for now." : t >= 20 ? "They have their doubts about you." : "You're losing them.";
// Added to your team's edge on every snap: up to 0.02 either way (half for a coordinator, whose players
// are one side of the ball)
const trustEdge = () => (!CAREER || !SEASON || !SEASON.myId ? 0 : (trustOf() - 50) / 50 * TRUST_EDGE * (coordRole() ? .5 : 1));
// How likely your players are to quit or enter the portal: up to a fifth more or less
const trustStay = s => (s && CAREER && CAREER.job && CAREER.job.id === s.id && s.coach === CAREER.coach ? 1 - (trustOf() - 50) / 50 * TRUST_LEAVE : 1);
function moveTrust(d) { const R = prOf(); R.t = Math.round(clamp(R.t + d, 0, 100) * 10) / 10; }
function moveRel(i, d) { const R = prOf(); R.rel[i] = Math.round(clamp(R.rel[i] + d, -REL_MAX, REL_MAX) * 10) / 10; }
// The three reporters who cover you, from your school and the year you came
function pressCorps() {
  const g = dice(hashSeed(`${SEASON.world}:${SEASON.myId}:${prRead().y}:corps`)), used = new Set(), out = [];
  while (out.length < 3) {
    const first = g.pick(PR_FIRST), last = g.pick(LAST_NAMES);
    if (used.has(first) || used.has(last)) continue;
    used.add(first); used.add(last); out.push(`${first} ${last}`);
  }
  return out;
}
const relWord = v => v >= REL_GOOD ? "likes you" : v <= -REL_GOOD ? "doesn't trust you" : "is fair with you";

/* ---------- The facts a question can use ---------- */
const saidLast = k => (SEASON.said || []).filter(x => x.k === k).slice(-1)[0] || null;
function pcBase() {
  const s = mySchool(), role = coordRole(), pro = inPros(), J = CAREER.job || {};
  const hist = (k, id) => { const x = saidLast(k); return !!x && x.w < SEASON.week && (id == null || x.id === id); };
  return {
    role, sideWord: role ? COORD_SIDE[role] : "team", town: s.town, place: pro ? "this city" : SEASON.lvl === "col" ? "this campus" : "this town",
    vets: pro ? "veterans" : "seniors", boss: role ? hcName() : `the ${bossWord()}`, ten: J.ten || 0, hot: false,
    said: k => hist(k), saidWho: hist,
    ago: k => { const x = saidLast(k), n = x ? SEASON.week - x.w : 0; return n <= 1 ? "last week" : n <= 4 ? `${numWords(n)} weeks ago` : "earlier this season"; }
  };
}
const PC_YARDS = { hs: [180, 110, 90], col: [270, 125, 110], pro: [285, 110, 110] };
// Your game, just finished (S is still there), as the reporters saw it
function pcFacts(gm, me) {
  const F = pcBase(), id = SEASON.myId, n = SEASON.week, T = S.teams[me], O = S.teams[1 - me], opp = SEASON.schools[opponentIn(gm, id)];
  const [us, them] = myScore(gm, id), games = myGames(), col = SEASON.lvl === "col", pro = inPros(), lv = pro ? "pro" : col ? "col" : "hs", J = CAREER.job || {};
  Object.assign(F, { us, them, m: Math.abs(us - them), won: us > them, tie: us === them, opp: `the ${opp.mascot}`, ot: gm.ot || 0, gp: games.length });
  F.w = games.filter(x => x.win).length; F.t = games.filter(x => x.us === x.them).length; F.l = F.gp - F.w - F.t; F.rec = recText(F);
  // Streaks: wins above zero, losses below; F.before is the one this game ended
  const run = list => { let k = 0; for (let i = list.length - 1; i >= 0; i--) { const v = Math.sign(list[i].us - list[i].them); if (!v || (k && Math.sign(k) !== v)) break; k += v; } return k; };
  F.stk = run(games); F.before = run(games.slice(0, -1));
  F.rival = rvTag(gm).replace(/^Rivalry: /, "");
  F.bowl = !!gm.bowl; F.ctitle = !!gm.ctitle; F.po = !F.bowl && (!!(gm.po || gm.post) || isPlayoffWeek(n)); F.title = !!gm.title; F.champ = F.title && F.won;
  const reg = pro ? PRO_REG : col ? COL_REG : REGULAR_WEEKS;
  F.late = n >= reg - 2 && n < reg; F.done = n === reg; F.halfAt = Math.floor((pro ? 17 : reg) / 2);
  const ev = weekEvents(n); F.hc = ev.includes("Homecoming") && gm.h === id; F.sn = ev.includes("Senior night");
  // Who was favored, on paper, and by how much (below zero: the other team)
  const [eh, ea] = expectedPoints(gm.h, gm.a, gm.neutral); F.fav = Math.round(gm.h === id ? eh - ea : ea - eh);
  // The biggest deficit, and the lead going into the fourth quarter
  F.dfc = 0; F.l4 = 0;
  S.log.slice().reverse().forEach(e => { const p = String(e.score || "").split("-").map(Number), d = p[me] - p[1 - me]; if (!Number.isFinite(d)) return; F.dfc = Math.max(F.dfc, -d); if (e.q <= 3) F.l4 = d; });
  // Team numbers
  Object.assign(F, { toU: T.st.to, toT: O.st.to, pen: T.st.pen, penY: T.st.penYds, d3: T.st.d3, d3c: T.st.d3c, yds: T.st.yds, oyds: O.st.yds, lowPts: pro ? 9 : col ? 10 : 7, highPts: pro ? 38 : col ? 42 : 40 });
  // Players
  const [QY, RY, WY] = PC_YARDS[lv], line = p => S.ps[p.id] || {}, top = (t, k, pos) => t.players.filter(p => !pos || pos.includes(p.pos)).sort((a, b) => (line(b)[k] || 0) - (line(a)[k] || 0))[0];
  const qb = top(T, "pa", ["QB"]);
  if (qb && line(qb).pa) {
    const x = line(qb);
    Object.assign(F, { qb: qb.last, qbId: qb.id, qbYds: x.py || 0, qbTd: x.ptd || 0, qbInt: x.pi || 0 });
    F.qbGood = F.qbYds >= QY && F.qbTd >= 2 && F.qbInt <= 1; F.qbBad = F.qbInt >= 2 && F.qbTd < F.qbInt;
  }
  const rb = top(T, "ry", ["RB"]), wr = top(T, "rcy", ["WR", "TE"]);
  if (rb && (line(rb).ry || 0) >= RY) Object.assign(F, { rb: rb.last, rbYds: line(rb).ry, rbAtt: line(rb).ru });
  if (wr && (line(wr).rcy || 0) >= WY) Object.assign(F, { wr: wr.last, wrYds: line(wr).rcy, wrRec: line(wr).rec });
  const dv = p => 3 * (line(p).sck || 0) + 4 * (line(p).int || 0) + .5 * (line(p).tk || 0) + 5 * (line(p).dtd || 0);
  const dfText = x => andList([x.tk ? plural(x.tk, "tackle") : "", x.sck ? plural(x.sck, "sack") : "", x.int ? plural(x.int, "interception") : ""].filter(Boolean));
  const df = T.players.filter(p => ["DL", "LB", "CB", "S"].includes(p.pos)).sort((a, b) => dv(b) - dv(a))[0];
  if (df && ((line(df).sck || 0) >= 2 || (line(df).int || 0) >= 2 || (line(df).tk || 0) >= (lv === "hs" ? 11 : 13))) Object.assign(F, { df: df.last, dfId: df.id, dfLine: dfText(line(df)) });
  const offText = p => { const x = line(p); return (x.ry || 0) >= (x.rcy || 0) ? `${x.ry} rushing yards` : `${plural(x.rec, "catch", "catches")} for ${x.rcy} yards`; };
  // The day's star, for something you said about him before
  const star = F.df ? [df, F.dfLine] : F.rb ? [rb, offText(rb)] : F.wr ? [wr, offText(wr)] : null;
  if (star) Object.assign(F, { star: star[0].last, starId: star[0].id, starLine: star[1] });
  // A first-year player's big day (in the pros, a rookie's isn't told apart from anyone's)
  if (!pro) {
    const yg = T.players.filter(p => p.yr === 9 && !["QB", "K", "P"].includes(p.pos)).map(p => [p, F.dfId === p.id ? 99 : Math.max(line(p).ry || 0, line(p).rcy || 0)]).sort((a, b) => b[1] - a[1])[0];
    if (yg && yg[1] >= 60) Object.assign(F, { young: yg[0].last, youngYr: "a freshman", youngLine: F.dfId === yg[0].id ? F.dfLine : offText(yg[0]) });
  }
  const k = top(T, "fga", ["K", "P"]);
  if (k && (line(k).fga || 0) - (line(k).fgm || 0) >= 2) Object.assign(F, { k: k.last, kMiss: line(k).fga - (line(k).fgm || 0) });
  const st = startersOf(mySchool()), hurt = ((SEASON.injLog || {})[n] || {}).game || [], h = hurt.map(x => T.players.find(p => p.id === x)).filter(p => p && st.has(p.id) && !["K", "P"].includes(p.pos)).sort((a, b) => ovr(b, b.pos) - ovr(a, a.pos))[0];
  if (h) F.hurt = h.last;
  const or = top(O, "ry"), ow = top(O, "rcy"), os = (line(or).ry || 0) >= RY + 10 ? [or, line(or).ry] : (line(ow).rcy || 0) >= WY + 25 ? [ow, line(ow).rcy] : null;
  if (os) Object.assign(F, { os: os[0].last, osPos: posName(os[0].pos).toLowerCase(), osYds: os[1] });
  // Your coordinators (yours only: a coordinator's a colleague)
  const C = F.role ? null : myStaff(), nm = c => (c ? staffName(c) : "");
  if (C) { F.oc = nm(C.oc); F.dc = nm(C.dc); }
  F.coBad = F.won ? null : F.oc && us <= F.lowPts ? { nm: F.oc, side: "offense" } : F.dc && them >= F.highPts ? { nm: F.dc, side: "defense" } : null;
  // Who's next, once it's known (a playoff round isn't until the week is over)
  const nw = nextGameWeek(), ng = nw && nw <= reg ? myGameIn(nw) : null;
  if (ng) {
    const o = SEASON.schools[opponentIn(ng, id)], r = lvRecord(o.id, weeksDone());
    F.nx = { the: `the ${o.mascot}`, rec: recText(r), w: r.w, l: r.l, gp: r.w + r.l + (r.t || 0), rival: !!rvTag(ng) };
  }
  F.nx3 = gamesLeft() >= 3;
  // (a team that's winning quiets the talk)
  F.hot = (J.sec != null ? J.sec : 60) < 45 && F.ten >= 1 && !(F.gp >= 4 && F.w >= F.l + 3);
  return F;
}
// Your regular-season games still to play
function gamesLeft() {
  const reg = inPros() ? PRO_REG : SEASON.lvl === "col" ? COL_REG : REGULAR_WEEKS;
  let k = 0;
  for (let n = Math.max(1, SEASON.week); n <= reg; n++) { const gm = myGameIn(n); if (gm && !played(gm)) k++; }
  return k;
}
// The next week you play (for a promise)
function nextGameWeek() {
  const last = inPros() ? PRO_LAST : SEASON.lvl === "col" ? COL_LAST : LAST_WEEK;
  for (let n = Math.max(1, SEASON.week); n <= last; n++) { const gm = myGameIn(n); if (gm && !played(gm)) return n; }
  return 0;
}

/* ---------- Picking the questions ---------- */
const PRESS_AGAIN = 4; // weeks before a question about a player can come back
function pickPress(F, k) {
  const asked = SEASON.pq || {}, n = SEASON.week, rel = prRead().rel, mine = c => c === "x" || (F.role ? c === { oc: "o", dc: "d" }[F.role] : true);
  const list = PRESS_Q.filter(([id, , , , c, when, , , fl]) => /^in\d/.test(id) === !!F.intro && mine(c) && (asked[id] == null || (fl && fl.rep && n - asked[id] >= PRESS_AGAIN)) && when(F)).map(x => {
    // A reporter who likes you goes easier; one who doesn't goes after you
    const hard = x[8] && x[8].hard, lean = rel[x[1]];
    return [x, x[2] + (hard ? -1.2 : .6) * lean + (F.intro ? 0 : hashSeed(`${SEASON.seed}:${n}:${x[0]}`) % 12)];
  }).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const out = [], topics = new Set(), by = [0, 0, 0], cap = k >= 4 ? 2 : 1;
  for (const strict of [true, false]) for (const x of list) {
    if (out.length >= k) break;
    if (topics.has(x[3]) || (strict && by[x[1]] >= cap)) continue;
    out.push(x); topics.add(x[3]); by[x[1]]++;
  }
  const say = t => (typeof t === "function" ? t(F) : t), who = { qb: [F.qbId, F.qb], df: [F.dfId, F.df], oc: [F.oc, F.oc], dc: [F.dc, F.dc] };
  return out.map(([id, r, , , , , q, as, fl]) => ({
    id, r, h: fl && fl.hard ? 1 : 0, q: say(q), a: null,
    as: as.map(([t, fx, need]) => { const e = Object.assign({}, fx); if (e.w) { [e.id, e.nm] = who[e.w] || []; delete e.w; } return need ? [say(t), e, need] : [say(t), e]; })
  }));
}
const noteAsked = P => { const A = SEASON.pq = SEASON.pq || {}; P.qs.forEach(q => { A[q.id] = P.w; }); };
// After your game. Four questions for the big ones, two for the rest, and one for a coordinator.
function newPresser(gm, me) {
  if (!CAREER || CAREER.noPress) { SEASON.press = null; return; }
  const F = pcFacts(gm, me), X = SEASON.pcDue || {};
  Object.assign(F, { broke: X.broke, kept: X.kept, vowBad: X.vowBad, vowGood: X.vowGood });
  SEASON.pcDue = null;
  const big = !!(F.rival || F.po || F.bowl || F.ctitle || F.title || F.hot), qs = pickPress(F, F.role ? 1 : big ? 4 : 2);
  SEASON.press = qs.length ? { w: SEASON.week, kind: F.champ ? "title" : F.rival ? "rival" : F.po ? "po" : F.hot ? "hot" : "game", qs } : null;
  if (SEASON.press) noteAsked(SEASON.press);
}
// A new job's introductory press conference, in its first camp (CAREER.pcAt: the school it was for).
// It's offered without being stored, and kept only once you answer it.
function introPending() {
  if (!CAREER || CAREER.noPress || !SEASON || !SEASON.myId || SEASON.phase !== "preseason" || CAREER.pcAt === SEASON.myId || SEASON.press) return null;
  const F = Object.assign(pcBase(), { intro: true });
  return { w: 0, kind: "intro", qs: pickPress(F, F.role ? 1 : 4) };
}
// (one left open by a version before Milestone 17 has no answers with it, so it's let go)
const pressNow = () => (SEASON && SEASON.press && SEASON.press.qs.every(q => q.as) ? SEASON.press : introPending());
const pressOpen = P => (P ? P.qs.find(q => q.a == null) || null : null);
// The answers you can give now: [[number, words]]. A promise needs a next game, and only one at a time;
// some answers need a better Media rating.
function pressAnswers(q) {
  const med = coachMed(CAREER.coach);
  return q.as.map((x, i) => [i, x[0], x[1], x[2]]).filter(([, , fx, need]) => (!need || med >= need) && (!fx.p || (!SEASON.promise && nextGameWeek())) && (!fx.v || (!SEASON.vow && gamesLeft() >= 3)));
}

/* ---------- Answering ---------- */
const coachMed = c => (c && c.med != null ? c.med : COACH_START);
// A better Media rating takes the edge off a bad reaction: 0.8 percent a point over 40, to 45 percent
const medSoft = () => clamp(1 - (coachMed(CAREER.coach) - 40) * .008, .55, 1);
// Answers it takes to go up a point: 5 at 40, one more for every 4 points
const medNeeds = r => 5 + Math.max(0, Math.floor((r - 40) / 4));
function growMedia() {
  const c = CAREER.coach;
  if (coachMed(c) >= RATING_MAX) return "";
  CAREER.med = (CAREER.med || 0) + 1;
  if (CAREER.med < medNeeds(coachMed(c))) return "";
  CAREER.med = 0; c.med = coachMed(c) + 1;
  return ` Your Media rating is up to ${c.med}.`;
}
// Moves the boosters or your job security, no more than 5 a season from talking. Returns the move.
function pressMove(k, d) {
  const M = SEASON.pmv = SEASON.pmv || { b: 0, j: 0 }, s = mySchool(), J = myJob(), to = clamp(M[k] + d, -PR_CAP, PR_CAP), x = to - M[k];
  M[k] = Math.round(to * 100) / 100;
  if (k === "b") s.bst = clamp(Math.round((boostersOf(s) + x) * 10) / 10, 0, 100);
  else J.sec = clamp(Math.round(((J.sec == null ? SEC_START : J.sec) + x) * 10) / 10, 0, 100);
}
// "The team loved that. The boosters didn't."
function reactText(fx, who) {
  const boss = coordRole() ? hcName() : `the ${bossWord()}`, good = [], bad = [];
  [["t", "the team"], ["b", "the boosters"], ["j", boss]].forEach(([k, nm]) => { const v = fx[k] || 0; if (v >= .3) good.push(nm); else if (v <= -.3) bad.push(nm); });
  const out = [];
  if (good.length) out.push(`${capFirst(andList(good))} ${good[0] === "the team" && good.length === 1 && fx.t >= 1.5 ? "loved" : "liked"} that.`);
  if (bad.length) out.push(good.length ? `${capFirst(andList(bad))} didn't.` : `${capFirst(andList(bad))} didn't like that.`);
  if (fx.r <= -.8) out.push(`${who} wasn't impressed.`);
  else if (fx.r >= 1) out.push(`${who} appreciated that.`);
  return out.length ? ` ${out.join(" ")}` : " Nobody thought much about it either way.";
}
// Answering the open question with its answer number i. Returns what to show and read out.
function answerPress(i) {
  if (!SEASON || !CAREER) return "";
  if (!pressNow()) return "";
  if (!SEASON.press) { SEASON.press = introPending(); CAREER.pcAt = SEASON.myId; noteAsked(SEASON.press); }
  const P = SEASON.press, q = pressOpen(P), A = q && pressAnswers(q).find(x => x[0] === +i);
  if (!A) return "";
  const [, words, fx0] = A, soft = medSoft(), fx = {}, corps = pressCorps();
  ["t", "b", "j", "r"].forEach(k => { const v = fx0[k] || 0; fx[k] = v < 0 ? v * soft : v; });
  // The boosters are part of the owner's mood in the pros, and a coordinator answers to his head coach
  if (inPros() || coordRole()) { fx.j += fx.b * .5; fx.b = 0; }
  q.a = +i;
  const said = reactText(fx, corps[q.r]);
  moveTrust(fx.t); moveRel(q.r, fx.r); pressMove("b", fx.b); pressMove("j", fx.j);
  let more = "";
  if (fx0.p) { SEASON.promise = { w: P.kind === "intro" ? 1 : nextGameWeek() }; more = " You just promised a win, and your team will play fired up."; }
  if (fx0.v) { SEASON.vow = { g: 0, w: 0, need: 2 }; more = " You need two wins in your next three games."; }
  if (fx0.s) { const L = SEASON.said = (SEASON.said || []).filter(x => x.k !== fx0.s || x.id !== fx0.id); L.push({ k: fx0.s, w: P.w, id: fx0.id, nm: fx0.nm }); }
  // A dodge on a hard question can bring one follow-up
  if (fx0.d && q.h && !P.fu && (prRead().rel[q.r] <= -3 || hashSeed(`${SEASON.seed}:${P.w}:${q.id}:fu`) % 2 === 0)) {
    const [id, t, as] = PRESS_FU[hashSeed(`${SEASON.seed}:${P.w}:fu`) % PRESS_FU.length];
    P.fu = 1; P.qs.splice(P.qs.indexOf(q) + 1, 0, { id, r: q.r, h: 0, q: t, a: null, as: clone(as) });
  }
  const up = growMedia(), done = !pressOpen(P);
  if (done) SEASON.press = null;
  return `"${words}"${said}${more}${up}${done ? " That's the press conference." : ""}`;
}
// Skipping: two a season are free, then every one costs you with the reporters
function skipCost() {
  SEASON.pskip = (SEASON.pskip || 0) + 1;
  if (SEASON.pskip <= PR_SKIPS) return false;
  [0, 1, 2].forEach(i => moveRel(i, -1.5));
  return true;
}
const skipsLeft = () => Math.max(0, PR_SKIPS - ((SEASON && SEASON.pskip) || 0));
function skipPress() {
  const P = pressNow();
  if (!P) return "";
  if (P.kind === "intro") CAREER.pcAt = SEASON.myId;
  SEASON.press = null;
  const cost = skipCost(), n = skipsLeft();
  return cost ? "You skipped the press conference. The reporters didn't like it." : `You skipped the press conference. ${n ? `${n} free ${n === 1 ? "skip" : "skips"} left this season.` : "That was your last free skip this season."}`;
}

/* ---------- After your game ---------- */
let pressSim = false; // your game is being simmed (season.js simMyGame): an open press conference just passes
function pressAfterGame(gm, me) {
  const n = SEASON.week, id = SEASON.myId, won = winnerOf(gm) === id, tie = !winnerOf(gm), s = mySchool(), due = {};
  // Playing on without facing the reporters counts as skipping them
  const open = SEASON.press && !pressSim && SEASON.press.qs.every(q => q.as && q.a == null) && !CAREER.noPress;
  if (open && skipCost()) feedAdd(n, "You left the reporters waiting last week, and they noticed.");
  // Last week's promise comes due
  const pay = (b, j, t) => { if (!inPros() && !coordRole()) s.bst = clamp(boostersOf(s) + b, 0, 100); const J = myJob(); J.sec = clamp((J.sec || 0) + j, 0, 100); moveTrust(t); };
  const P = SEASON.promise;
  if (P && P.w === n) {
    if (won) { pay(1.5, 1, 2); due.kept = 1; feedAdd(n, "You promised a win, and delivered."); }
    else if (!tie) { pay(-2, -1.5, -1.5); due.broke = 1; feedAdd(n, "You promised a win, and didn't deliver. People noticed."); }
  }
  if (P && P.w <= n) SEASON.promise = null;
  // And two wins in three games
  const V = SEASON.vow;
  if (V) {
    V.g++; if (won) V.w++;
    if (V.w >= V.need) { pay(2, 2.5, 2); due.vowGood = V.w; feedAdd(n, "You asked to be judged on three games, and won enough of them."); SEASON.vow = null; }
    else if (V.g >= 3) { pay(-2, -2.5, -1); due.vowBad = V.w; feedAdd(n, "You asked to be judged on three games, and didn't win enough of them."); SEASON.vow = null; }
  }
  // The locker room: winning helps, losing hurts, more in a big game, and it all settles back toward 50.
  // With press conferences off, it only settles.
  if (CAREER) {
    const big = rvTag(gm) || gm.title || isPlayoffWeek(n);
    moveTrust((TRUST_START - prOf().t) * TRUST_BACK + (CAREER.noPress || tie ? 0 : (won ? TRUST_WIN : -TRUST_LOSS) + (big ? (won ? TRUST_BIG : -TRUST_BIG) : 0)));
  }
  SEASON.pcDue = due;
  newPresser(gm, me);
}
