// Your coordinators (Milestone 16): who they are, the offseason, and games they call for you.
const { load } = require("./load.js");
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const J = (g, x) => JSON.parse(g(`JSON.stringify(${x})`));
function career(seed) {
  const g = load().__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Pat", "Ruiz", "teach", "bal", "bal"); newSeason(${seed}, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
  return g;
}
const regular = g => g(`simCamp(); APP.screen = "season"`);
const CALL = `(() => { const off = S.side === "off", pk = pkgChoices(off).includes(S.pkgSel) ? S.pkgSel : pkgChoices(off)[0], ids = (off ? offCallsFor(pk) : defCallsFor()); act("pkg", { v: pk }); act("pick", { v: ids[Math.floor(Math.random() * ids.length)] }); act("lock"); })()`;
// Plays your game this week, answering every stop. Counts the phases it stopped at.
function playGame(g, duty, opts) {
  opts = opts || {};
  g(`CAREER.duty = Object.assign(newDuty(), ${JSON.stringify(duty)}); APP.screen = "season"; act("playgame"); if (APP.screen !== "game") act("playgame");`);
  if (opts.every) g(`S.everyPlay = true`);
  const n = {}; let k = 0, clockStops = 0, bad = "";
  while (g("S.phase") !== "final" && k++ < 2500) {
    const ph = g("S.phase"), side = g("S.side");
    n[ph === "call" ? ph + side : ph] = (n[ph === "call" ? ph + side : ph] || 0) + 1;
    if (opts.view && !/<(h2|p|button)/.test(g("currentView()()"))) bad = "a screen that doesn't draw: " + ph;
    if (ph === "result" && g("clockStop()")) clockStops++;
    if (opts.each) opts.each(g, ph, n);
    if (ph === "toss") g(`act("toss", { v: S.toss.step === "call" ? "heads" : S.toss.hs ? "defense" : "receive" })`);
    else if (ph === "call") g(CALL);
    else if (ph === "los") g(`act("snap")`);
    else if (ph === "result") g(`act("cont")`);
    else if (ph === "drive") g(`act("drivego")`);
    else if (ph === "close") g(`act("${opts.take ? "closetake" : "closeleave"}")`);
    else if (ph === "fourth") g(`act("fourth", { v: ["go", "punt", "fg"].filter(v => v === "go" || (v === "punt" ? puntAvailable() : fgAvailable()))[Math.floor(Math.random() * 2) % (1 + puntAvailable() + fgAvailable())] })`);
    else if (ph === "pat") g(`act("pat", { v: "kick" })`);
    else if (ph === "halftime") g(`act("half")`);
    else g("autoStep()");
  }
  return Object.assign(n, { steps: k, clockStops, bad, done: g("S.phase") === "final", rec: g("!!S.season.done") });
}
const nextWeek = g => g(`if (APP.screen === "game") APP.screen = "season"; finishWeek(); APP.screen = "season"`);

// ---- Who they are ----
{
  const g = career(901), T = J(g, "myStaff()");
  ok(T && T.oc && T.dc && ["call", "gm", "sct", "dev"].every(k => T.oc[k] >= 20 && T.dc[k] <= 92) && T.oc.pay === 0, "a new career starts with both coordinators, unpaid in high school");
  ok(g("staffGrowMul('qb')") >= 1 && g("staffGrowMul('qb')") <= 1.1 && g("staffGrowMul('kick')") === 1, "his position groups grow a little faster");
  ok(g("staffOpen()") === true, "you can hire in preseason camp");
  const pool = J(g, "staffPool(myStaff(), 'oc')");
  ok(pool.length === 6 && J(g, "staffPool(myStaff(), 'oc')").map(c => c.last).join() === pool.map(c => c.last).join(), "six candidates, the same ones each time");
  ok(g("staffPool(myStaff(), 'oc').filter(c => staffCan(myStaff(), 'oc', c)).length") >= 2, "at least two would come");
  g(`act("staff")`);
  const v = g("vStaff()");
  ok(/Your coordinators<\/h2>/.test(v) && (v.match(/data-a="staffhire"/g) || []).length >= 4 && (v.match(/data-a="stafffire"/g) || []).length === 2, "the staff page has both jobs and their candidates");
  const i = g("staffPool(myStaff(), 'oc').findIndex(c => staffCan(myStaff(), 'oc', c))"), who = g(`staffName(staffPool(myStaff(), 'oc')[${i}])`);
  g(`act("staffhire", { t: "oc", v: "${i}" })`);
  ok(g("staffName(myStaff().oc)") !== who, "hiring over somebody asks for a second tap");
  g(`act("staffhire", { t: "oc", v: "${i}" })`);
  ok(g("staffName(myStaff().oc)") === who && g("staffPool(myStaff(), 'oc').length") === 5, "then he's yours");
  g(`act("stafffire", { v: "dc" }); act("stafffire", { v: "dc" })`);
  ok(g("myStaff().dc") === null && /no defensive coordinator/.test(g("needsPanel()")), "letting one go leaves the job open, and Home says so");
  regular(g);
  ok(!!g("myStaff().dc") && g("staffOpen()") === false && !/data-a="staffhire"/.test(g(`(() => { act("staff"); return vStaff(); })()`)), "once the season starts an open job is filled and hiring is over");
  // Learning a scheme
  g(`Object.assign(myStaff().oc, { sty: "air", know: {} })`);
  ok(g("staffCall(myStaff().oc, 'bal')") < g("myStaff().oc.call"), "a scheme he doesn't know costs him");
  for (let k = 0; k < 11; k++) g("staffGameLearn()");
  ok(g("staffCall(myStaff().oc, 'bal')") === g("myStaff().oc.call"), "and he learns it over a season");
}

// ---- Games ----
{
  const g = career(902); regular(g);
  let r = playGame(g, {}, { view: true });
  ok(r.done && r.rec && !r.drive && !r.close && !r.fourth && r.calloff > 15 && r.calldef > 15, `calling your own plays is the game it always was (${JSON.stringify(r)})`);
  nextWeek(g);
  r = playGame(g, { off: true, def: true }, { view: true });
  ok(r.done && r.rec && !r.bad && !r.calloff && !r.calldef && !r.los && r.drive >= 10, `both handed off: a stop at each possession, and no plays to call (${JSON.stringify(r)})`);
  nextWeek(g);
  r = playGame(g, { def: true }, { view: true });
  ok(r.done && !r.bad && r.calloff > 10 && !r.calldef && r.drive === 1 && !r.fourth, `the defense handed off: you call the offense (${JSON.stringify(r)})`);
  nextWeek(g);
  r = playGame(g, { off: true }, { view: true });
  ok(r.done && !r.bad && !r.calloff && r.calldef > 10 && r.drive === 1, `the offense handed off: you call the defense (${JSON.stringify(r)})`);
  nextWeek(g);
  r = playGame(g, { off: true, def: true, all: true });
  ok(r.done && !r.fourth && !r.close && !r.pat && !r.penalty && !r.clockStops && !r.kickchoice && !r.trychoice && !r.toss, `the staff running it all never asks (${JSON.stringify(r)})`);
  nextWeek(g);
  r = playGame(g, { off: true, def: true }, { every: true });
  ok(r.done && r.result > 80 && r.drive === 1, `hearing every play still works (${JSON.stringify(r)})`);
  ok(g("SEASON.xp.filter(e => e.why === 'snaps').length") === 6, "every one of those games earned snap XP");
}
// Stops: fourth downs, the close game, the clock, over a lot of games
{
  let fourth = 0, close = 0, clock = 0, took = 0, misc = 0, badFourth = 0, games = 0, twice = 0;
  for (let k = 0; k < 4; k++) {
    const g = career(910 + k); regular(g);
    for (let w = 0; w < 5; w++) {
      const take = w % 2 === 0;
      const r = playGame(g, { off: true, def: true, misc: w !== 4 }, { take, each: (g, ph, n) => {
        if (ph === "fourth" && !(g("S.down") === 4 && (g("S.toGo") <= 2 || g("fgAvailable()") || g("S.quarter") >= 4))) badFourth++;
        if (ph === "close" && !(g("S.quarter") >= 4 && g("Math.abs(S.teams[0].score - S.teams[1].score)") <= 8)) badFourth++;
      } });
      games++; fourth += r.fourth || 0; close += r.close || 0; clock += r.clockStops; if ((r.close || 0) > 1) twice++;
      if (take && r.close) { took++; if (!(r.calloff || r.calldef)) badFourth++; if (!g("CAREER.duty.off")) badFourth++; }
      if (w === 4) misc += (r.pat || 0) + (r.penalty || 0) + (r.toss || 0);
      if (!r.done) badFourth += 10;
      nextWeek(g);
    }
  }
  ok(!badFourth && !twice && fourth > games && fourth < games * 12, `fourth downs that matter stop and ask (${fourth} in ${games} games)`);
  ok(close > 3 && close <= games && took > 0, `a close game asks once; taking over lasts that game (${close} of ${games}, ${took} taken)`);
  ok(clock > 5, `the clock stops for you late in a half (${clock})`);
  ok(misc > 5, `and tries, penalties and the toss come back with their switch (${misc})`);
}
// Changing it in the middle of a game, from every kind of moment
{
  const g = career(930); regular(g); let flips = 0, wrong = 0;
  for (let w = 0; w < 5; w++) {
    const r = playGame(g, w % 2 ? { off: true, def: true } : {}, { each: (g, ph, n) => {
      if (Math.random() > .15 || ph === "final") return;
      const was = J(g, "[youCallOff(myGameTeam()), youCallDef(myGameTeam())]");
      g(`act("duties")`);
      if (g("APP.screen") !== "duties" || !/Back to the game/.test(g("vDuties()"))) { wrong++; return; }
      const log = g("S.log.length"), k = ["off", "def", "all"][flips % 3];
      g(`act("duty", { v: "${k}", k: String(dutyNow()["${k}"] ? 0 : 1) })`);
      if (g("S.log.length") !== log) wrong++; // nothing plays until you go back
      g(`act("dutydone")`); flips++;
      const p2 = g("S.phase"), now = J(g, "[youCallOff(myGameTeam()), youCallDef(myGameTeam())]");
      if (k !== "all" && was[k === "off" ? 0 : 1] === now[k === "off" ? 0 : 1]) wrong++;
      if (p2 === "call" && !(g("S.side") === "off" ? g("youCallOff(S.poss)") : g("youCallDef(1 - S.poss)"))) wrong++;
      if (g("S.phase") === "final") return;
    } });
    if (!r.done) wrong += 100;
    nextWeek(g);
  }
  ok(flips > 20 && !wrong, `handed off and taken back ${flips} times mid-game (${wrong} wrong)`);
  // From a stop
  while (!g("!!myGameIn(SEASON.week)")) nextWeek(g);
  g(`CAREER.duty = Object.assign(newDuty(), { off: true, def: true }); APP.screen = "season"; act("playgame"); if (APP.screen !== "game") act("playgame")`);
  ok(g("S.phase") === "drive" && g("S.log.length") === 0 && !!g("S.teams[myGameTeam()].gp"), "the game waits before the first snap, with your game plan in");
  g(`act("takeback", { v: "off" })`);
  ok(g("CAREER.duty.off") === false && g("CAREER.duty.def") === true, "one tap takes a side back, for good");
  // Saves
  ok(g(`(() => { const s = JSON.parse(JSON.stringify(S)); S = s; act("drivego"); return S.phase; })()`) !== "drive", "a game saved at a stop goes on");
  for (const k of ["poss", "half"]) g(`act("simto", { v: "${k}" })`);
  ok(["halftime", "final"].includes(g("S.phase")), "Sim ahead works with a coordinator calling plays");
  g("simToEnd(); recordMyGame(); finishWeek()");
  // Key moments hand you the plays
  let got = 0;
  for (let w = 0; w < 4 && g("SEASON.phase") === "regular"; w++) { g(`CAREER.duty = Object.assign(newDuty(), { off: true, def: true }); APP.screen = "season"; act("keygame")`); if (g("S.phase") !== "final") { got++; ok(g("handing(myGameTeam())") === false && g("S.phase") !== "close", "key moments gives you the plays"); g("simToEnd(); recordMyGame()"); } nextWeek(g); }
}
// His ratings matter: the same team, called by a great staff and a poor one
{
  const g = career(940); regular(g);
  const pts = v => g(`(() => { const gm = myGameIn(1), a = [0, 0]; for (let i = 0; i < 120; i++) { const T = myStaff(); ["oc", "dc"].forEach(r => Object.assign(T[r], { call: ${v}, gm: ${v}, sct: ${v}, sty: mySchool()[staffSide(r)] })); CAREER.duty = Object.assign(newDuty(), { off: true, def: true, all: true }); startMyGame(); simToEnd(); const me = S.teams.findIndex(t => t.id === SEASON.myId); a[0] += S.teams[me].score; a[1] += S.teams[1 - me].score; } S = null; return (a[0] - a[1]) / 120; })()`);
  const hi = pts(85), lo = pts(25);
  ok(hi - lo > 4, `a great staff is worth points over a poor one (${hi.toFixed(1)} against ${lo.toFixed(1)} a game)`);
}

// ---- The offseason, over whole careers ----
{
  let left = 0, better = 0, seasons = 0, filled = 0;
  for (let k = 0; k < 2; k++) {
    const g = career(950 + k);
    for (let y = 0; y < 5; y++) {
      g("STAFF_ROLES.forEach(r => { if (!myStaff()[r]) staffAutoHire(myStaff(), r); })");
      const call = g("[myStaff().oc, myStaff().dc].reduce((t, c) => t + c.call + c.gm + c.sct + c.dev, 0)"), was = J(g, "[staffName(myStaff().oc), staffName(myStaff().dc)]");
      g("simCamp(); simSeason(); act('offseason')"); seasons++;
      const T = J(g, "CAREER.staff");
      left += (T.oc ? 0 : 1) + (T.dc ? 0 : 1);
      if (T.oc && T.dc && [T.oc, T.dc].reduce((t, c) => t + c.call + c.gm + c.sct + c.dev, 0) > call) better++;
      g(`(() => { const M = SEASON.market; if (M && !M.done) act("stay"); })()`);
      if (g("!!SEASON.market && SEASON.market.done && !CAREER.next && iRun()")) ok(/Your coordinators/.test(g("vOffseason()")), "the offseason screen leads to the staff page");
      g(`act("nextyear")`);
      if (g("SEASON.phase") !== "preseason") break;
    }
  }
  ok(seasons === 10 && better >= 5 && left <= 8, `coordinators improve, and some move on (${better} better, ${left} gone in ${seasons} seasons)`);
}
// A new job: theirs are there, and yours can be asked once
{
  let yes = 0, no = 0;
  for (let k = 0; k < 12; k++) {
    const g = career(970 + k); g("myStaff()");
    const mine = g("staffName(CAREER.staff.oc)"), to = g(`SEASON.districts[SEASON.district - 1].ids.find(id => id !== SEASON.myId)`), old = g("SEASON.myId");
    g(`SEASON.schools[SEASON.myId].coach = genCoach(dice(5), "1A"); SEASON.myId = "${to}"; mySchool().coach = CAREER.coach; CAREER.job.id = "${to}"; APP.screen = "season"`);
    ok(g("myStaff().sid") === to && g("staffName(myStaff().oc)") !== mine && g("staffName(myStaff().prev.oc)") === mine, "a new school has its own staff, and yours is remembered");
    if (!k) ok(new RegExp(mine).test(g("needsPanel()")), "Home says you can ask him to follow you");
    g(`act("staff"); act("stafffollow", { v: "oc" })`);
    if (g("staffName(myStaff().oc)") === mine) yes++; else { no++; ok(/staying put/.test(g("vStaff()")) && !/data-a="stafffollow" data-v="oc"/.test(g("vStaff()")), "a no is a no"); }
  }
  ok(yes > 1 && no > 1, `some follow you (${yes} yes, ${no} no)`);
}
// College and the pros: salaries inside a staff budget
["col", "pro"].forEach(lvl => {
  const g = career(990);
  const id = g(`Object.keys(${lvl === "col" ? "OTHER" : "THIRD"}.schools)[7]`);
  g(`CAREER.next = { lvl: "${lvl}", id: "${id}", ctl: false, role: "" }; simCamp(); simSeason(); act("offseason"); CAREER.next = { lvl: "${lvl}", id: "${id}", ctl: false, role: "" }; SEASON.market.done = true; act("nextyear")`);
  ok(g("SEASON.lvl") === lvl && g("SEASON.myId") === id, `${lvl}: there`);
  const T = J(g, "myStaff()"), b = g("staffBudget(mySchool())");
  ok(T.oc.pay > 0 && (lvl === "pro" || T.oc.pay + T.dc.pay <= b) && T.prev && T.prev.oc, `${lvl}: paid, within the budget (${T.oc.pay} and ${T.dc.pay} of ${b})`);
  g(`act("staff")`);
  ok((lvl === "pro" ? /pays whatever they cost/ : /Your staff budget is \$/).test(g("vStaff()")), `${lvl}: and the page says what it is`);
  let hired = 0;
  ["oc", "dc"].forEach(r => { const i = g(`staffPool(myStaff(), "${r}").findIndex(c => staffCan(myStaff(), "${r}", c))`); ok(i >= 0, `${lvl}: somebody affordable for ${r}`); if (i >= 0) { g(`staffHire("${r}", ${i})`); hired++; } });
  ok(lvl === "pro" || g("myStaff().oc.pay + myStaff().dc.pay") <= b, `${lvl}: hiring stays inside it`);
  g("simCamp(); if (inPros() && cutWait()) autoCut && autoCut(); APP.screen = 'season'");
  if (g("SEASON.phase") === "regular" && g("!!myGameIn(SEASON.week)")) { const r = playGame(g, { off: true, def: true }); ok(r.done && r.drive >= 10, `${lvl}: a game your staff calls (${JSON.stringify(r)})`); }
});
// A career, and a game in progress, saved before coordinators existed
{
  const g = career(996); regular(g);
  g(`act("playgame"); if (APP.screen !== "game") act("playgame");`);
  for (let k = 0; k < 400 && g("S.quarter") < 2; k++) { const ph = g("S.phase"); if (ph === "call") g(CALL); else if (ph === "los") g(`act("snap")`); else if (ph === "result") g(`act("cont")`); else if (ph === "toss") g(`act("toss", { v: S.toss.step === "call" ? "heads" : S.toss.hs ? "defense" : "receive" })`); else g("autoStep()"); }
  g(`delete CAREER.staff; delete CAREER.duty; S.teams.forEach(t => { delete t.hand; delete t.scp; delete t.snm; }); delete S.staffed; delete S.opening; CAREER.job.ten = 2;`);
  ok(g("myStaff().oc.yrs") === 2 && g("staffCall(myStaff().oc, mySchool().off) === myStaff().oc.call"), "a career from before this has coordinators who know its schemes");
  g(`act("duties"); act("duty", { v: "off", k: "1" }); act("duty", { v: "def", k: "1" }); act("dutydone")`);
  let k = 0; while (g("S.phase") !== "final" && k++ < 400) { const ph = g("S.phase"); if (ph === "call" || ph === "los") break; g(ph === "drive" ? `act("drivego")` : ph === "fourth" ? `act("fourth", { v: "go" })` : ph === "close" ? `act("closeleave")` : ph === "result" ? `act("cont")` : ph === "halftime" ? `act("half")` : "autoStep()"); }
  ok(g("S.phase") === "final", "and the game it was in the middle of can be handed off");
}
// Contracts: buyouts, renewals, and jobs nobody settled
["col"].forEach(lvl => {
  const g = career(1200), rate = .6;
  const id = g(`Object.keys(${lvl === "col" ? "OTHER" : "THIRD"}.schools)[9]`);
  g(`CAREER.next = { lvl: "${lvl}", id: "${id}", ctl: false, role: "" }; simCamp(); simSeason(); act("offseason"); CAREER.next = { lvl: "${lvl}", id: "${id}", ctl: false, role: "" }; SEASON.market.done = true; act("nextyear"); act("staff")`);
  ok(["oc", "dc"].every(r => { const n = g(`myStaff().${r}.ct`); return typeof n === "number" && n >= 1 && n <= 3; }) && !/\b1 years/.test(g("vStaff()")), `${lvl}: contracts of one to three years`);
  g(`Object.assign(myStaff().oc, { ct: 2 })`);
  const pay = g("myStaff().oc.pay"), room = g("staffRoom(myStaff(), 'oc')");
  ok(/costs \$[\d,]+ a year for 2 years/.test(g("vStaff()")), `${lvl}: the page gives the buyout before you act`);
  g(`act("stafffire", { v: "oc" }); act("stafffire", { v: "oc" })`);
  const owed = g("staffDead(myStaff())");
  ok(Math.abs(owed - pay * rate) <= 2500 && g("staffRoom(myStaff(), 'oc')") === room - owed && /buyouts this year/.test(g("vStaff()")), `${lvl}: letting one go early costs ${rate * 100} percent of his salary a year (${owed} of ${pay})`);
  ok(g("staffPool(myStaff(), 'oc').some(c => staffCan(myStaff(), 'oc', c))"), `${lvl}: and the job can still be filled`);
  g(`(() => { const T = myStaff(), i = staffPool(T, "oc").findIndex(c => staffCan(T, "oc", c)); staffHire("oc", i); })()`);
  // Years come off, and buyouts end
  g(`(() => { const T = myStaff(); T.oc.ct = 1; T.dc.ct = 3; T.oc.born = T.dc.born = SEASON.year - 45; T.yr = null; staffYear(0); T.yr = null; })()`);
  ok((!g("!!myStaff().oc") || g("staffUp(myStaff().oc)")) && g("myStaff().dead.length") === 1 && g("myStaff().dead[0].ct") === 1, `${lvl}: a year comes off every contract and buyout`);
  // Renewing
  g(`(() => { const T = myStaff(); ["oc", "dc"].forEach(r => { if (!T[r]) staffAutoHire(T, r); }); T.oc.ct = 0; T.dc.ct = 2; T.dead = []; T.dc.pay = staffRange(mySchool())[0]; Object.assign(T.oc, { call: 50, gm: 50, sct: 50, dev: 50, pay: staffRange(mySchool())[0] }); APP.screen = "staff"; })()`);
  const was = g("myStaff().oc.pay");
  ok(/data-a="staffrenew"/.test(g("vStaff()")) && /needs a new contract/.test(g("needsPanel()")), `${lvl}: a contract that's up asks for a new one`);
  g(`act("staffrenew", { v: "oc" })`);
  ok(g("myStaff().oc.ct") >= 1 && g("myStaff().oc.pay") >= was * 1.04, `${lvl}: renewed, with a raise`);
  // Left alone
  g(`Object.assign(myStaff().oc, { ct: 0 }); SEASON.phase = "regular"`);
  ok(g("myStaff().oc.ct") >= 1 && /your staff renewed it/.test(g("myStaff().log.join(' ')")), `${lvl}: unsettled by week 1, the staff renews it`);
  g(`(() => { SEASON.phase = "preseason"; const T = myStaff(); Object.assign(T.oc, { ct: 0, call: 92, gm: 92, sct: 92, dev: 92, last: "Toogood" }); T.dc.pay = staffBudget(mySchool()); T.log = []; SEASON.phase = "regular"; })()`);
  ok(g("myStaff().oc.last") !== "Toogood" && /couldn't cover/.test(g("myStaff().log.join(' ')")), `${lvl}: or he leaves, when the budget can't cover him`);
});
// Offers from bigger programs, and going over the budget to keep somebody
{
  const g = career(1400), f = (...a) => g(`stretchFor(${a.join()})`);
  ok(f(.9, 1, false, false) === .2 && f(.5, 1, false, false) === 0 && f(.3, 2, false, false) === 0 && f(.65, 1, false, false) === .12 && f(.8, -.5, false, false) === .1 && f(.9, -2, false, false) === 0 && f(.9, 1, true, false) === 0 && f(.6, 1, false, true) === .2, "the school goes over budget for a winner whose coach is doing well, up to 20 percent");
  const big = g(`Object.keys(SEASON.schools).find(id => SEASON.schools[id].cls === "3A")`);
  const tries = (stay, act) => { let left = 0; for (let k = 0; k < 40; k++) { g(`(() => { const T = myStaff(); if (!T.oc) staffAutoHire(T, "oc"); Object.assign(T.oc, { last: "Z${k}", offer: { id: "${big}", pay: 0, stay: ${stay} } }); APP.screen = "staff"; })()`); g(act); if (!g("myStaff().oc")) left++; } return left; };
  ok(tries(1, `act("staffmatch", { v: "oc" })`) === 0 && tries(0, `act("staffmatch", { v: "oc" })`) === 40, "a high school coordinator asked to stay goes by his odds");
  ok(tries(1, `act("staffgoes", { v: "oc" })`) === 40, "or you can let him go");
  g(`(() => { const T = myStaff(); staffAutoHire(T, "oc"); T.oc.offer = { id: "${big}", pay: 0, stay: 1 }; APP.screen = "staff"; })()`);
  ok(/Ask .* to stay/.test(g("vStaff()")) && /has an offer/.test(g("needsPanel()")) && !/data-a="stafffire" data-v="oc"/.test(g("vStaff()")), "the offer is on the staff page and on Home");
  ok(g("staffPool(myStaff(), 'oc').length") === 0, "(every candidate had been hired and gone by then, and the job was still filled)");
  g(`SEASON.phase = "regular"`);
  ok(g("!!myStaff().oc && !myStaff().oc.offer"), "unanswered by week 1, the staff asks him");
}
["FCS", "G5"].forEach(cls => {
  const g = career(1410), id = g(`Object.keys(OTHER.schools).find(k => OTHER.schools[k].cls === "${cls}" && OTHER.schools[k].trad > 45 && OTHER.schools[k].trad < 60)`), mv = `CAREER.next = { lvl: "col", id: "${id}", ctl: false, role: "" };`;
  g(`${mv} simCamp(); simSeason(); act("offseason"); ${mv} SEASON.market.done = true; act("nextyear"); myStaff()`);
  const b = g("staffBudget(mySchool())"), big = g(`Object.keys(SEASON.schools).find(k => SEASON.schools[k].cls === "P4")`);
  const set = (pay, stretch) => g(`(() => { const T = myStaff(); ["oc", "dc"].forEach(r => { if (!T[r]) staffAutoHire(T, r); delete T[r].offer; T[r].ct = 2; }); T.dead = []; T.stretch = ${stretch}; T.dc.pay = ${b} / 2; T.oc.pay = ${b} / 2; T.oc.offer = { id: "${big}", pay: ${pay}, stay: 1 }; T.pool = null; APP.screen = "staff"; })()`);
  const over = Math.round(b * .6 / 5000) * 5000;
  set(over, 0); ok(!g("offerCan(myStaff(), 'oc')") && /the school will go to/.test(g("vStaff()")), `${cls}: over budget after an ordinary year, it can't be matched`);
  set(over, .2); ok(g("offerCan(myStaff(), 'oc')") && /over budget, and the school will cover it/.test(g("vStaff()")), `${cls}: after a big one, the school goes over`);
  ok(!g(`staffFitsNew(myStaff(), "oc", ${over})`), `${cls}: but not to hire somebody new`);
  g(`act("staffmatch", { v: "oc" })`);
  ok(g("myStaff().oc.pay") === over && g("myStaff().oc.ct") >= 2 && g("myStaff().oc.pay + myStaff().dc.pay") <= b * 1.2 + 1, `${cls}: matched, with a new contract`);
  set(b, .2); ok(!g("offerCan(myStaff(), 'oc')"), `${cls}: past 20 percent, he's gone`);
  g(`act("staffgoes", { v: "oc" })`); ok(g("myStaff().oc") === null && g("staffDead(myStaff())") === 0, `${cls}: and no buyout is owed`);
});
// The pros: money is never in the way, and the roster decides who'll come
{
  const g = career(1500), id = g(`Object.keys(THIRD.schools)[5]`), mv = `CAREER.next = { lvl: "pro", id: "${id}", ctl: false, role: "" };`;
  g(`${mv} simCamp(); simSeason(); act("offseason"); ${mv} SEASON.market.done = true; act("nextyear"); act("staff")`);
  ok(g(`["oc", "dc"].every(r => staffPool(myStaff(), r).every(c => staffFitsNew(myStaff(), r, 50000000)) && staffFitsKeep(myStaff(), r, 50000000))`), "no salary is too much for a pro team");
  g(`Object.assign(myStaff().oc, { ct: 3, pay: 6000000 })`);
  ok(g("staffBuyout(myStaff().oc)") === 0 && !/budget|buyout/i.test(g("vStaff()")), "and there's no budget or buyout on the page");
  // The same candidates, with the best roster and with the worst
  const can = v => g(`(() => { const s = mySchool(), keep = s.players.map(p => clone(p.r)); s.players.forEach(p => { for (const k in p.r) p.r[k] = ${v}; }); const n = STAFF_ROLES.map(r => staffPool(myStaff(), r).filter(staffWilling).length).reduce((a, b) => a + b, 0), st = rosterStand(s), top = STAFF_ROLES.filter(r => staffWilling(staffPool(myStaff(), r)[0])).length; s.players.forEach((p, i) => { p.r = keep[i]; }); return [n, st, top]; })()`);
  g("CAREER.prep = 45"); const best = can(95), worst = can(30);
  ok(best[1] === 100 && worst[1] === 0 && best[0] > worst[0] && worst[0] >= 4, `a poor roster can't land as many (${best.join("/")} against ${worst.join("/")})`);
  g(`Object.assign(myStaff().oc, { ct: 0, call: 92, gm: 92, sct: 92, dev: 92, last: "Star" }); (() => { while (inCamp() && !(cutWait() && !practiced())) { if (!campNext()) break; } SEASON.phase = "regular"; })()`);
  ok(g("myStaff().oc.last") === "Star" && g("myStaff().oc.ct") >= 1, "a star's new contract always gets done");
}
// Calling your own plays: what each of his ratings still does
{
  const g = career(1300); regular(g);
  const set = v => g(`Object.assign(myStaff().oc, { sct: ${v}, gm: ${v} }); Object.assign(myStaff().dc, { sct: 40 })`);
  set(80); g(`CAREER.duty = newDuty(); while (!myGameIn(SEASON.week)) finishWeek(); SEASON.practice = null; holdPractice()`);
  const P = J(g, "SEASON.practice"), want = Math.min(3, P.prep + 1);
  ok(P.prep > 0 && P.prepD === want && P.prepO === P.prep, `a sharp offensive coordinator fills out the report on their defense only (${P.prep}, ${P.prepO}, ${P.prepD})`);
  ok(P.prepD === P.prep || /filled out the report on their defense/.test(g("vScout()")), "and the report says who did it");
  g("startMyGame()"); let p = J(g, "S.teams[myGameTeam()].prep");
  ok(p.kd > p.ko && p.ko > 0, `with a bigger edge on their calls (${p.kd.toFixed(3)} against ${p.ko.toFixed(3)})`);
  g("CAREER.coach.gm = 40; S.teams[myGameTeam()].coach.gm = 40");
  ok(/percent to convert/.test(g("fourthDownNote(myGameTeam())")), "he gives fourth-down odds as a percentage");
  set(40); g("S = null; SEASON.practice = null; holdPractice(); startMyGame(); S.teams[myGameTeam()].coach.gm = 40");
  ok(g("SEASON.practice.prepD") === g("SEASON.practice.prep") && !/percent to convert/.test(g("fourthDownNote(myGameTeam())")), "and a weaker one does neither");
  const learn = k => g(`(() => { const s = clone(mySchool()); s.coach = CAREER.coach; const T = myStaff(); Object.assign(T.oc, { sty: s.off === "air" ? "gnp" : "air", know: { [s.off]: ${k} } }); const ids = schemePlaysAt(s.off, schoolLvl(s)); ids.forEach(id => { s.mastery[id] = 20; }); installPlays(s, 4, [], null); return ids.reduce((t, id) => t + s.mastery[id], 0); })()`);
  const hi = learn(1), lo = learn(.35);
  ok(hi > lo, `one who knows your scheme teaches its plays faster (${hi.toFixed(1)} against ${lo.toFixed(1)})`);
}
// A coordinator has no staff of his own
{
  const g = career(995);
  g(`CAREER.job.role = "oc"`);
  ok(g("myStaff()") === null && g(`(() => { APP.screen = "season"; act("staff"); act("duties"); return APP.screen; })()`) === "season", "a coordinator has no coordinators");
}
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
