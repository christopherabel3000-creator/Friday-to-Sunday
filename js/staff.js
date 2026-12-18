// Friday to Sunday: your coordinators (Milestone 16). When you run a program you have an offensive and a
// defensive coordinator: who they are, hiring and firing them, what they learn, and who calls the plays.
"use strict";

/* ---------- Who they are ---------- */
// CAREER.staff: { sid: the school, oc, dc: coordinators (null while a job is open), prev: the ones you
// left at your last job, until they've been asked, pool: the offseason's candidates, log: what
// happened this offseason, yr: the last season that's been through staffYear }
// A coordinator: { first, last, born, sty: the scheme he knows best, know: { scheme: 0 to 1 } for others
// he's learned, call, gm, sct, dev: his ratings, pay, yrs: seasons with you }
const STAFF_ROLES = ["oc", "dc"];
const STAFF_RATINGS = [["call", "Play-calling"], ["gm", "Game management"], ["sct", "Scouting"], ["dev", "Development"]];
const STAFF_MAX = 92, STAFF_POOL = 6;
const staffSide = role => role === "oc" ? "off" : "def";
const staffName = c => `${c.first} ${c.last}`;
// The season a coordinator hired now would coach
const staffYearNow = () => SEASON.phase === "offseason" ? SEASON.year + 1 : SEASON.year;
const staffAge = c => staffYearNow() - c.born;
const staffValue = c => .4 * c.call + .2 * (c.gm + c.sct + c.dev);
const staffBase = cls => COACH_LEVEL[cls] || 42;
function genStaff(g, role, s, lift) {
  const base = g.n(staffBase(s.cls) + (lift || 0) + ((s.trad == null ? 50 : s.trad) - 50) * .08, 6), c = { first: g.pick(COACH_FIRST), last: g.pick(LAST_NAMES) };
  STAFF_RATINGS.forEach(([k]) => { c[k] = clamp(Math.round(base + g.n(0, 6)), 20, STAFF_MAX); });
  c.born = staffYearNow() - clamp(Math.round(g.n(43, 9)), 27, 64);
  c.sty = role === "oc" ? styleFor(g.w({ bal: 3, gnp: 3, air: 2, wc: 2, opt: 1 }), schoolLvl(s)) : g.w({ bal: 3, blz: 2, nfz: 2, rs: 2 });
  c.know = {}; c.yrs = 0; c.pay = staffPay(c, s);
  return c;
}

/* ---------- Money ---------- */
// High school coordinators are teachers who coach: nothing to pay. College and the pros have a staff
// salary budget for the two of them, apart from the players' money: bigger at a proud program and for
// a coach with a name. A coordinator's salary goes by how good he is for the level, set when he's hired.
const staffPays = s => levelOf(s.cls) !== "hs";
const staffRange = s => COORD_PAY[isPro(s.cls) ? "PRO" : s.cls];
const to5k = n => Math.round(n / 5000) * 5000;
function staffPay(c, s) {
  if (!staffPays(s)) return 0;
  const [lo, hi] = staffRange(s), t = clamp((staffValue(c) - staffBase(s.cls) + 10) / 24, 0, 1);
  return to5k(lo + (hi - lo) * Math.pow(t, 1.3));
}
function staffBudget(s) {
  if (!staffPays(s)) return 0;
  const [lo, hi] = staffRange(s);
  return 2 * to5k(lo + (hi - lo) * (.25 + .0035 * (s.trad == null ? 50 : s.trad) + .002 * myRep()));
}
// What's left for this job, with the other coordinator paid (or enough kept back to hire one)
function staffRoom(T, role) {
  const other = T[role === "oc" ? "dc" : "oc"], s = mySchool();
  return staffPays(s) ? staffBudget(s) - Math.max(other ? other.pay : 0, staffRange(s)[0]) : 0;
}
const staffFits = (T, role, pay) => !staffPays(mySchool()) || pay <= staffRoom(T, role);

/* ---------- Your staff ---------- */
// You hire and fire from the end of the job market to the end of preseason camp
const staffOpen = () => iRun() && !CAREER.wait && (SEASON.phase === "preseason" || (SEASON.phase === "offseason" && !CAREER.next && marketClosed()));
// The coordinators a school has when you get there. A coach who's been at his school a while (a career
// from before Milestone 16) has had them long enough to know his schemes.
function staffInherit(s) {
  const g = dice(hashSeed(`${s.seed || s.id}:${staffYearNow()}:staff`)), old = !!(CAREER.job && CAREER.job.ten > 0), T = { sid: s.id, oc: null, dc: null, prev: null, pool: null, log: [], yr: null };
  STAFF_ROLES.forEach(role => {
    const c = genStaff(g, role, s);
    if (old) { c.yrs = CAREER.job.ten; c.know[s[staffSide(role)]] = 1; }
    if (staffPays(s)) c.pay = Math.min(c.pay, staffBudget(s) / 2);
    T[role] = c;
  });
  return T;
}
function myStaff() {
  if (!CAREER || CAREER.wait || !iRun() || SEASON.phase === "pick") return null;
  let T = CAREER.staff;
  if (!T || T.sid !== SEASON.myId) {
    const prev = T && (T.oc || T.dc) ? { oc: T.oc, dc: T.dc, from: T.sid, said: {} } : null;
    T = CAREER.staff = staffInherit(mySchool());
    T.prev = prev;
  }
  // Once the season starts, hiring is over: an open job goes to the best coach who'd take it
  if (["regular", "playoffs"].includes(SEASON.phase)) {
    STAFF_ROLES.forEach(role => { if (!T[role]) staffAutoHire(T, role); });
    T.prev = T.pool = null;
  }
  return T;
}

/* ---------- Schemes ---------- */
// He runs your scheme. One he doesn't know costs him up to 10 points of play-calling, and he learns it
// over about a season of games.
const KNOW_START = .35, KNOW_GAME = .06, KNOW_COST = 10;
const staffKnow = (c, sty) => c.sty === sty ? 1 : Math.min(1, (c.know && c.know[sty]) || KNOW_START);
const staffCall = (c, sty) => Math.round(c.call - KNOW_COST * (1 - staffKnow(c, sty)));
function staffGameLearn() {
  const T = myStaff(), s = T && mySchool();
  if (T) STAFF_ROLES.forEach(role => { const c = T[role], sty = s[staffSide(role)]; if (c && c.sty !== sty) (c.know = c.know || {})[sty] = Math.min(1, Math.round((staffKnow(c, sty) + KNOW_GAME) * 100) / 100); });
}

/* ---------- What he's worth during the week ---------- */
// His position groups grow a little faster, whoever calls the plays: from nothing at a Development of
// 35 to 10 percent at 85
function staffGrowMul(unit) {
  const T = CAREER && CAREER.staff && SEASON && iRun() && CAREER.staff.sid === SEASON.myId ? CAREER.staff : null;
  const role = STAFF_ROLES.find(r => COORD_UNITS[r].includes(unit)), c = T && role ? T[role] : null;
  return c ? 1 + clamp((c.dev - 35) * .002, 0, .1) : 1;
}

/* ---------- The end of the season ---------- */
// Each coordinator gets a year better (young ones the most), and a good one, at a winning program, may
// leave for a head coaching job. Called once, with the season's review (jobs.js).
function staffYear(pct) {
  if (!iRun()) { if (CAREER) CAREER.staff = null; return; }
  const T = myStaff(), s = mySchool();
  if (!T || T.yr === SEASON.year) return;
  T.yr = SEASON.year; T.log = []; T.pool = null; T.prev = null;
  STAFF_ROLES.forEach(role => {
    const c = T[role];
    if (!c) return;
    const g = dice(hashSeed(`${SEASON.seed}:${s.id}:${role}:staffyear`)), age = SEASON.year + 1 - c.born, was = staffValue(c), title = COORD_ROLES[role].toLowerCase();
    const odds = age < 40 ? [.25, .45, .3] : age < 50 ? [.45, .45, .1] : age < 60 ? [.75, .25, 0] : [.9, .1, 0];
    const up = [];
    STAFF_RATINGS.forEach(([k, nm]) => {
      const r = g.f(), n = (r < odds[0] ? 0 : r < odds[0] + odds[1] ? 1 : 2) + (k === "call" && pct >= .7 ? 1 : 0), to = Math.min(STAFF_MAX, c[k] + n);
      if (to > c[k]) up.push(`${nm.toLowerCase()} ${c[k]} to ${to}`);
      c[k] = Math.max(c[k], to);
    });
    c.yrs++;
    if (age >= 64 && g.f() < .3) { T.log.push(`${staffName(c)}, your ${title}, retired.`); T[role] = null; return; }
    if (g.f() < clamp(.03 + .012 * (was - staffBase(s.cls)) + .25 * Math.max(0, pct - .6), .02, .3)) { T.log.push(`${staffName(c)}, your ${title}, left to be a head coach.`); T[role] = null; return; }
    if (up.length) T.log.push(`${staffName(c)} got better: ${andList(up)}.`);
  });
}

/* ---------- Hiring ---------- */
// Six candidates for each job, the same ones all offseason. The better he is for the level, the more he
// wants: your reputation and the program's tradition, half and half. Two will always come.
const staffAppeal = () => .5 * myRep() + .5 * (mySchool().trad == null ? 50 : mySchool().trad);
function staffPool(T, role) {
  const key = `${T.sid}:${staffYearNow()}`, s = mySchool();
  if (!T.pool || T.pool.key !== key) {
    const g = dice(hashSeed(`${SEASON.world}:${key}:pool`));
    T.pool = { key, oc: [], dc: [] };
    STAFF_ROLES.forEach(r => {
      const list = [];
      for (let i = 0; i < STAFF_POOL; i++) {
        const c = genStaff(g, r, s, i < 2 ? 5 : 0);
        c.want = clamp(Math.round(22 + 4 * (staffValue(c) - staffBase(s.cls)) + g.n(0, 8)), 0, 95);
        list.push(c);
      }
      list.sort((a, b) => staffValue(b) - staffValue(a));
      list.slice(-2).forEach(c => { c.want = 0; c.pay = staffPays(s) ? Math.min(c.pay, staffRange(s)[0]) : 0; });
      T.pool[r] = list;
    });
  }
  return T.pool[role];
}
const staffWilling = c => staffAppeal() >= c.want;
const staffCan = (T, role, c) => staffWilling(c) && staffFits(T, role, c.pay);
function staffTake(T, role, c) {
  T.pool[role] = T.pool[role].filter(x => x !== c);
  const was = T[role];
  delete c.want; c.yrs = 0;
  T[role] = c;
  return was;
}
function staffHire(role, i) {
  const T = myStaff(), c = T && staffOpen() && STAFF_ROLES.includes(role) ? staffPool(T, role)[i] : null;
  if (!c || !staffCan(T, role, c)) return "";
  const was = staffTake(T, role, c);
  return `${staffName(c)} is your ${COORD_ROLES[role].toLowerCase()}${was ? `, replacing ${staffName(was)}` : ""}.`;
}
function staffFire(role) {
  const T = myStaff(), c = T && staffOpen() && STAFF_ROLES.includes(role) ? T[role] : null;
  if (!c) return "";
  T[role] = null;
  return `You let ${staffName(c)} go. If you don't hire somebody by week 1, your staff does.`;
}
function staffAutoHire(T, role) {
  const list = staffPool(T, role), c = list.find(x => staffCan(T, role, x)) || list[list.length - 1];
  staffTake(T, role, c);
  T.log.push(`The ${COORD_ROLES[role].toLowerCase()} job was still open in week 1, so your staff hired ${staffName(c)}.`);
}

/* ---------- Following you to a new job ---------- */
// Each coordinator you left can be asked once. He's likelier to come the longer you've worked together
// and the bigger the step up, and he has to fit the new school's budget.
function staffFollowPay(c) { return staffPay(c, mySchool()); }
function staffAskFollow(role) {
  const T = myStaff(), P = T && staffOpen() ? T.prev : null, c = P && P[role];
  if (!c || P.said[role]) return "";
  const pay = staffFollowPay(c), old = (findNamed(P.from) || [])[1], diff = old && old.cls ? hcBarOf(mySchool()) - hcBarOf(old) : 0;
  if (!staffFits(T, role, pay)) return "";
  const yes = seededRandom(hashSeed(`${SEASON.world}:${P.from}:${T.sid}:${role}:follow`))() < clamp(.45 + .06 * c.yrs + .008 * diff, .15, .95);
  P.said[role] = yes ? "yes" : "no";
  if (!yes) return `${staffName(c)} is staying put.`;
  const was = T[role];
  c.pay = pay; T[role] = c; P[role] = null;
  return `${staffName(c)} is coming with you as ${COORD_ROLES[role].toLowerCase()}${was ? `, replacing ${staffName(was)}` : ""}.`;
}

/* ---------- Who calls the plays ---------- */
// CAREER.duty: { off, def: true when a coordinator calls that side, clock: true when your staff runs
// timeouts late in a half, misc: true when your staff decides tries, penalties, the toss and onside
// kicks, all: true when your staff runs the whole game without stopping to ask }. It carries from game
// to game. In a game the team has its own copy (S.teams[me].hand), since you can take the calls back
// for one game only. clock, misc and all count only while a coordinator is calling plays.
const newDuty = () => ({ off: false, def: false, clock: false, misc: true, all: false });
const myDuty = () => CAREER.duty || (CAREER.duty = newDuty());
// One switch. "All" hands off both sides, and taking either side back ends it.
function dutyFlip(d, k) {
  if (!["off", "def", "clock", "misc", "all"].includes(k)) return d;
  d[k] = !d[k];
  if (k === "all" && d.all) d.off = d.def = true;
  if ((k === "off" || k === "def") && !d[k]) d.all = false;
  return d;
}
// What your team takes into a game: each coordinator as the play-calling code reads a coach, and who calls what
function staffGame(s) {
  const T = myStaff();
  if (!T || !T.oc || !T.dc) return {};
  const cp = role => { const c = T[role], v = staffCall(c, s[staffSide(role)]); return coachParams({ off: v, def: v, gm: c.gm, sct: c.sct }); };
  return { scp: { off: cp("oc"), def: cp("dc") }, snm: { off: staffName(T.oc), def: staffName(T.dc) }, hand: clone(myDuty()) };
}
