// Milestone 17: press conferences. The questions, who reacts, the locker room's trust, promises,
// follow-ups, skipping, the Media rating, coordinators and older saves. Usage: node tests/press.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const start = seed => { const g = load().__get; g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Chris", "Abel", "qb", "bal", "bal"); newSeason(${seed}, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`); return g; };

// ---- The list itself ----
{
  const g = start(101);
  ok(g("PRESS_Q.length") >= 60 && g("new Set(PRESS_Q.map(q => q[0])).size === PRESS_Q.length"), "sixty or more questions, each with its own id");
  ok(g("PRESS_Q.every(q => [0, 1, 2].includes(q[1]) && 'hodx'.includes(q[4]) && q[7].length >= 3 && q[7].filter(a => !a[2]).length >= 3)"), "each has a reporter and at least three answers anyone can give");
  // Nothing pleases everybody by much: an answer that costs nothing is modest, unless it takes a Media rating
  ok(g("PRESS_Q.every(q => q[7].every(a => a[2] || ['t', 'b', 'j', 'r'].reduce((n, k) => n + Math.max(0, a[1][k] || 0), 0) <= 2.6))"), "no answer is worth too much");
  ok(g("(() => { const T = PRESS_Q.flatMap(q => q[7].map(a => a[0])).filter(t => typeof t === 'string' && t.length > 20); return new Set(T).size === T.length; })()"), "no answer is used for two questions");
}

// ---- The first press conference, drawing, and reactions ----
{
  const g = start(101), save = g("JSON.stringify([SEASON, CAREER])");
  g("pressPanel(); mediaPanel(); vCoach();");
  ok(g("JSON.stringify([SEASON, CAREER])") === save, "drawing stores nothing");
  ok(g("pressNow().qs.length") === 4 && g("new Set(pressCorps()).size") === 3 && g("trustOf()") === 50, "four questions, three reporters, and trust at 50");
  const corps = g("JSON.stringify(pressCorps())"), t = g("answerPress(2)");
  ok(/The team loved that\. The boosters didn't\./.test(t) && g("trustOf()") > 50, "an answer says who liked it, and moves trust");
  ok(g("JSON.stringify(pressCorps())") === corps, "the reporters keep their names");
  ok(/Locker room trust: 5\d out of 100/.test(g("mediaPanel()")), "trust is on the coach's page");
  g("while (SEASON.press) answerPress(pressAnswers(pressOpen(SEASON.press))[0][0]);");
  ok(g("introPending()") === null, "it's held once");
}

// ---- A promise, a dodge, a skip, and what's remembered ----
{
  const g = start(101);
  g("CAREER.pcAt = SEASON.myId; simCamp(); simMyGame(); finishWeek();");
  ok(g("SEASON.press && SEASON.press.qs.length") >= 2 && g("SEASON.press.qs.every(q => q.q.length > 8 && !/undefined|NaN/.test(q.q))"), "questions after the game, in words");
  const put = (id, extra) => g(`(() => { const F = Object.assign(pcBase(), { gp: 5, w: 2, l: 3, rec: "2-3", stk: -3, won: false, m: 7, nx3: true, qb: "Hill", qbId: "x1", qbInt: 3, qbBad: true, nx: { the: "the Hawks" } }, ${extra || "{}"}), x = PRESS_Q.find(q => q[0] === "${id}"), say = t => typeof t === "function" ? t(F) : t;
    SEASON.press = { w: SEASON.week - 1, kind: "game", qs: [{ id: x[0], r: x[1], h: x[8] && x[8].hard ? 1 : 0, q: say(x[6]), a: null, as: x[7].map(a => [say(a[0]), a[1]].concat(a[2] ? [a[2]] : [])) }] }; })()`);
  put("nxany");
  ok(/promised a win/.test(g("answerPress(2)")) && g("SEASON.promise.w === SEASON.week"), "an answer can promise the next game");
  put("nxany");
  ok(g("pressAnswers(pressOpen(SEASON.press)).length") === 2, "and not a second one at the same time");
  g("SEASON.press = null; simMyGame();");
  const kept = g("winnerOf(myGameIn(SEASON.week)) === SEASON.myId");
  ok(g("!SEASON.promise") && g("SEASON.press.qs.map(q => q.id)").includes(kept ? "cbkept" : "cbbroke"), "the promise comes due, and the reporters ask about it");
  g("finishWeek();");
  put("lstreak");
  ok(/two wins in your next three/.test(g("answerPress(3)")) && g("SEASON.vow.need") === 2, "judge me on the next three games");
  g("SEASON.press = null; for (let i = 0; i < 3; i++) { simMyGame(); finishWeek(); SEASON.press = null; }");
  ok(g("SEASON.vow") === null && g("SEASON.feed.some(x => /judged on three games/.test(x.t))"), "it's settled within three games");
  g("CAREER.job.pr.rel = [0, -5, 0];");
  put("qbbad");
  g("answerPress(4)");
  ok(g("SEASON.press && SEASON.press.qs.length") === 2 && /^fu/.test(g("pressOpen(SEASON.press).id")), "dodging a reporter who doesn't trust you brings a follow-up");
  g("answerPress(2)");
  ok(!g("SEASON.press"), "just the one");
  put("qbbad");
  const four = g("pressAnswers(pressOpen(SEASON.press)).length");
  g("CAREER.coach.med = 50");
  ok(g("pressAnswers(pressOpen(SEASON.press)).length") === four + 1, "a Media rating of 50 opens another answer");
  // Skipping
  g("CAREER.job.pr.rel = [0, 0, 0]; SEASON.pskip = 0;");
  const say = [1, 2, 3].map(() => { put("lossany"); return g("skipPress()"); });
  ok(/1 free skip left/.test(say[0]) && /last free skip/.test(say[1]) && /didn't like it/.test(say[2]) && g("CAREER.job.pr.rel.every(x => x === -1.5)"), "two skips are free, and the third costs you");
  // Simming past one is never a skip, and going on to play is
  put("lossany"); g("SEASON.pskip = 0; if (SEASON.phase !== 'over' && myGameIn(SEASON.week)) simMyGame();");
  ok(g("SEASON.pskip") === 0, "simming past a press conference isn't a skip");
}
{
  const g = start(101);
  g("CAREER.pcAt = SEASON.myId; simCamp(); simMyGame(); finishWeek(); startMyGame(); simToEnd(); recordMyGame();");
  ok(g("SEASON.pskip") === 1, "playing on without answering is a skip");
}

// ---- Trust: the edge, who leaves, and the settling ----
{
  const g = start(101);
  g("simCamp(); prOf();");
  g("CAREER.job.pr.t = 100"); const hi = [g("trustEdge()"), g("trustStay(mySchool())")];
  g("CAREER.job.pr.t = 0"); const lo = [g("trustEdge()"), g("trustStay(mySchool())")];
  ok(hi[0] === .02 && lo[0] === -.02 && Math.abs(hi[1] - .8) < 1e-9 && Math.abs(lo[1] - 1.2) < 1e-9, "trust is worth up to 0.02 a snap, and a fifth of the players who'd leave");
  ok(g("trustStay(SEASON.schools[SEASON.districts[0].ids[1]])") === 1, "other schools aren't touched");
  g("CAREER.job.pr.t = 90; CAREER.noPress = true; for (let i = 0; i < 5; i++) { simMyGame(); finishWeek(); }");
  const t = g("trustOf()");
  ok(t < 90 && t > 50 && !g("SEASON.press"), `turned off, trust only settles toward 50 (${t})`);
}

// ---- Limits over a season, with every kind of answer ----
for (const [i, how] of ["x => -(x[2].t || 0)", "x => (x[2].t || 0)", "x => -((x[2].b || 0) + (x[2].j || 0))"].entries()) {
  const g = start(120 + i);
  g(`globalThis.face = () => { for (let k = 0; k < 9 && pressOpen(pressNow()); k++) { const A = pressAnswers(pressOpen(pressNow())).slice().sort((x, y) => { const f = ${how}; return f(x) - f(y); }), t = answerPress(A[0][0]); if (!t || /undefined|NaN/.test(t)) throw new Error(t); } }; face(); simCamp(); while (SEASON.phase !== "over") { simMyGame(); if (!finishWeek()) break; face(); }`);
  ok(g("Math.abs(SEASON.pmv.b)") <= 5 && g("Math.abs(SEASON.pmv.j)") <= 5 && g("trustOf()") >= 0 && g("trustOf()") <= 100, "talking moves the boosters and your job no more than 5 a season");
  ok(g("CAREER.coach.med") > 41 && g("CAREER.coach.med") < 50, `Media grows a few points in a season (${g("CAREER.coach.med")})`);
}

// ---- Coordinators, and saves from before ----
{
  const g = start(101);
  g(`mySchool().coach = outsideCoach(mySchool()); CAREER.job.role = "dc"; CAREER.staff = null; CAREER.pcAt = SEASON.myId; simCamp();`);
  let good = true;
  for (let i = 0; i < 6; i++) { g("SEASON.press = null; simMyGame(); finishWeek();"); good = good && g("SEASON.press.qs.length") === 1 && g("PRESS_Q.find(q => q[0] === SEASON.press.qs[0].id)[4]") !== "o" && g("PRESS_Q.find(q => q[0] === SEASON.press.qs[0].id)[4]") !== "h"; }
  ok(good, "a defensive coordinator gets one question, never about the offense");
  const b = g("boostersOf(mySchool())");
  g("while (pressOpen(pressNow())) answerPress(pressAnswers(pressOpen(pressNow()))[0][0]);");
  ok(g("boostersOf(mySchool())") === b, "and the boosters don't listen to him");
}
{
  const g = start(101);
  g(`SEASON.press = { w: 1, kind: "win", qs: [{ q: "Big win today.", a: null }] }; delete CAREER.coach.med;`);
  ok(g("pressNow()") === null && g("pressPanel()") === "", "a press conference left open by an older version is let go");
  g("applySave(upgradeSave(JSON.parse(JSON.stringify(currentSave()))))");
  ok(g("CAREER.coach.med") === 40, "and an older coach gets a Media rating of 40");
}
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
