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
// High school coordinators are teachers who coach: nothing to pay. A college has a staff salary budget
// for the two of them, apart from the players' money: bigger at a proud program and for a coach with a
// name. A pro team pays whatever a coordinator costs, buyouts too: there, only its roster and its coach's
// reputation decide who'll come. A coordinator's salary goes by how good he is for the level, set when he's hired.
const staffPays = s => levelOf(s.cls) !== "hs";
const staffCapped = s => levelOf(s.cls) === "col";
const staffRange = s => COORD_PAY[isPro(s.cls) ? "PRO" : s.cls];
const to5k = n => Math.round(n / 5000) * 5000;
function staffPay(c, s) {
  if (!staffPays(s)) return 0;
  const [lo, hi] = staffRange(s), t = clamp((staffValue(c) - staffBase(s.cls) + 10) / 24, 0, 1);
  return to5k(lo + (hi - lo) * Math.pow(t, 1.3));
}
function staffBudget(s) {
  if (!staffCapped(s)) return 0;
  const [lo, hi] = staffRange(s);
  return 2 * to5k(lo + (hi - lo) * (.25 + .0035 * (s.trad == null ? 50 : s.trad) + .002 * myRep()));
}
// What's left for this job, with buyouts and the other coordinator paid (or enough kept back to hire one)
function staffRoom(T, role) {
  const other = T[role === "oc" ? "dc" : "oc"], s = mySchool();
  return staffCapped(s) ? staffBudget(s) - Math.max(other ? other.pay : 0, staffRange(s)[0]) - staffDead(T) : 0;
}
// (a school can always find the lowest salary at its level, so a job can always be filled)
const staffFits = (T, role, pay) => !staffCapped(mySchool()) || pay <= staffRoom(T, role) || pay <= staffRange(mySchool())[0];
// Keeping somebody you have: a winning school with a coach doing well goes over the budget for that, by
// up to a fifth (T.stretch, a share of the budget, set by the season just played: staffYear)
const STRETCH_MAX = .2;
const staffKeepRoom = (T, role) => staffRoom(T, role) + staffBudget(mySchool()) * (T.stretch || 0);
const staffFitsKeep = (T, role, pay) => staffFits(T, role, pay) || pay <= staffKeepRoom(T, role);
// Nothing at .500, all of it at .750; half as much when the season was a little short of expectations,
// and none well short of them or after a firing. A title is worth all of it.
function stretchFor(pct, g, fired, champ) {
  if (fired || g <= -1) return 0;
  return Math.round(STRETCH_MAX * 100 * (champ ? 1 : clamp((pct - .5) / .25, 0, 1)) * (g < 0 && !champ ? .5 : 1)) / 100;
}
// The same for somebody new, with the buyout of the one he'd replace
const staffFitsNew = (T, role, pay) => !staffCapped(mySchool()) || staffFits(T, role, pay <= staffRange(mySchool())[0] ? pay : pay + staffBuyout(T[role]));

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
    if (staffPays(s)) { if (staffCapped(s)) c.pay = Math.min(c.pay, staffBudget(s) / 2); c.ct = staffTerm(g); }
    T[role] = c;
  });
  return T;
}
function myStaff() {
  if (!CAREER || CAREER.wait || !iRun() || SEASON.phase === "pick") return null;
  let T = CAREER.staff;
  if (!T || T.sid !== SEASON.myId) {
    const prev = T && (T.oc || T.dc) ? { oc: T.oc, dc: T.dc, from: T.sid, said: {} } : null;
    if (prev) STAFF_ROLES.forEach(r => { if (prev[r]) delete prev[r].offer; });
    T = CAREER.staff = staffInherit(mySchool());
    T.prev = prev;
  }
  staffCtFix(T, mySchool());
  // Once the season starts, hiring is over: an open job goes to the best coach who'd take it
  if (["regular", "playoffs"].includes(SEASON.phase)) {
    STAFF_ROLES.forEach(role => { if (T[role] && T[role].offer) staffAutoOffer(T, role); if (staffUp(T[role])) staffAutoRenew(T, role); if (!T[role]) staffAutoHire(T, role); });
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

// Film study: the offensive coordinator studies their defense, the defensive coordinator their offense.
// At a Scouting of 55 and up his half of the report is one level fuller, and over 45 he adds to the
// edge on the calls you studied, up to a fifth more at 85.
const STAFF_SHARP = 55;
const staffPrepLevel = (lv, role) => { const T = myStaff(), c = T && T[role]; return lv && c && c.sct >= STAFF_SHARP ? Math.min(3, lv + 1) : lv; };
const staffFilmMul = role => { const T = myStaff(), c = T && T[role]; return c ? 1 + clamp((c.sct - 45) * .005, 0, .2) : 1; };
// The week's film for your team: each side's calls and edge from its own level and coordinator. mul: what
// your perks and film room add
function staffPrep(P, sct, mul) {
  const no = { k: 0, off: {}, def: {} }, o = prepFrom(P.film, P.prepO != null ? P.prepO : P.prep, sct) || no, d = prepFrom(P.film, P.prepD != null ? P.prepD : P.prep, sct) || no;
  if (!o.k && !d.k) return null;
  return { k: Math.max(o.k, d.k) * mul, off: o.off, def: d.def, ko: o.k * mul * staffFilmMul("dc"), kd: d.k * mul * staffFilmMul("oc") };
}
// Install: a coordinator who knows your scheme teaches its own plays up to 15 percent faster
const STAFF_TEACH = .15;
function staffTeachMul(s, side) {
  if (!SEASON || !iRun() || s.id !== SEASON.myId || !isYou(s.coach)) return 1;
  const T = myStaff(), c = T && T[side === "off" ? "oc" : "dc"];
  return c ? 1 + STAFF_TEACH * clamp((staffKnow(c, s[side]) - KNOW_START) / (1 - KNOW_START), 0, 1) : 1;
}
// Fourth downs: at a Game management of 50 and up, your offensive coordinator has the odds as a percentage (ui_game.js)
const STAFF_ODDS = 50;

/* ---------- Contracts ---------- */
// In college and the pros a coordinator signs for one to three years (c.ct: years left; 0: it's up).
// Letting one go early, or replacing him, costs a college a buyout out of its staff budget: 60 percent of
// his salary each year he had left (T.dead: [{ name, pay, ct }]). A pro team just pays him off. When a contract is up he wants what a coach that good gets now, and at least 5
// percent more. Nobody has a contract in high school.
const CT_WORDS = n => n === 1 ? "1 year" : `${n} years`;
const staffTerm = g => +g.w({ 1: 2, 2: 4, 3: 3 });
// (nothing is owed to one who's leaving for another job)
const staffBuyout = c => c && c.pay && c.ct > 0 && !c.offer && staffCapped(mySchool()) ? to5k(c.pay * BUYOUT) : 0;
const staffDead = T => !staffCapped(mySchool()) ? 0 : (T.dead || []).reduce((n, d) => n + d.pay, 0);
// A coordinator hired before there were contracts gets the years his name rolls
function staffCtFix(T, s) {
  STAFF_ROLES.forEach(role => { const c = T[role]; if (c && c.ct == null) c.ct = staffPays(s) ? 1 + hashSeed(`${s.id}:${staffName(c)}:ct`) % 3 : 0; });
}
const staffUp = c => !!(c && c.pay && c.ct === 0 && !c.offer);
const staffRenewPay = c => Math.max(staffPay(c, mySchool()), to5k(c.pay * 1.05));
const staffRenewYears = c => 1 + hashSeed(`${staffName(c)}:${staffYearNow()}:term`) % 3;
function staffLetGo(T, c) {
  const pay = staffBuyout(c);
  if (pay) (T.dead = T.dead || []).push({ name: staffName(c), pay, ct: c.ct });
  return pay;
}
function staffRenew(role) {
  const T = myStaff(), c = T && staffOpen() ? T[role] : null;
  if (!staffUp(c)) return "";
  const pay = staffRenewPay(c);
  if (!staffFitsKeep(T, role, pay)) return "";
  c.pay = pay; c.ct = staffRenewYears(c);
  return `${staffName(c)} signed for ${CT_WORDS(c.ct)} at ${moneyText(pay)} a year.`;
}

/* ---------- Offers from bigger programs ---------- */
// A bigger program may want him as its coordinator (c.offer: { id: the school, pay, stay: the odds he
// stays if you match it }). In college you can match its salary, over budget if you've been winning;
// in high school, where nobody's paid for it, you can ask him to stay. He's likelier to the closer the
// two programs are in size and the longer he's been with you. Unanswered by week 1, your staff matches
// when the budget allows. A pro coordinator only leaves to be a head coach.
// About three offers in five come from a prouder program at your own level, when there is one: those are
// the ones a school can hope to match.
const OFFER_UP = 8, OFFER_FAR = 45, OFFER_PEER = 4, OFFER_PEERS = .6;
function offerSchool(g, s) {
  const bar = hcBarOf(s), top = s.cls === "6A" || s.cls === "P4", out = [], next = [], peer = [];
  allWorlds().forEach(W => { for (const id in W.schools) {
    const x = W.schools[id], d = hcBarOf(x) - bar;
    if (levelOf(x.cls) === levelOf(s.cls)) { if (x.cls === s.cls && d >= OFFER_PEER) peer.push(id); else if (d >= OFFER_UP && d <= OFFER_FAR) out.push(id); }
    else if (top && LEVEL_RANK[levelOf(x.cls)] === LEVEL_RANK[levelOf(s.cls)] + 1 && ["PRO", "D3", "D2"].includes(x.cls)) next.push(id);
  } });
  const up = next.length && (!out.length || g.f() < .35) ? next : out, list = peer.length && (!up.length || g.f() < OFFER_PEERS) ? peer : up;
  return list.length ? g.pick(list) : "";
}
function staffOffer(g, c, s) {
  const id = offerSchool(g, s);
  if (!id) return null;
  const x = jobSchool(id), d = hcBarOf(x) - hcBarOf(s), paid = staffPays(s), far = levelOf(x.cls) !== levelOf(s.cls);
  const pay = paid ? Math.max(staffPay(c, x), to5k(c.pay * 1.15)) : 0;
  return { id, pay, stay: Math.round(100 * clamp((paid ? .95 : .55 + 1.5 * ((CAREER.staff || {}).stretch || 0)) - .008 * (far ? 60 : d) + .03 * c.yrs, .2, .95)) / 100 };
}
const offerOdds = o => o.stay >= .75 ? "will very likely stay" : o.stay >= .5 ? "will probably stay" : "might still go";
const offerCan = (T, role) => { const c = T[role]; return !!(c && c.offer) && (!staffPays(mySchool()) || staffFitsKeep(T, role, c.offer.pay)); };
// Matching the offer (or asking him to stay). The answer is settled by the dice for that offer.
function staffMatch(role) {
  const T = myStaff(), c = T && T[role];
  return c && staffOpen() && offerCan(T, role) ? staffAnswer(T, role) : "";
}
function staffAnswer(T, role) {
  const c = T[role], o = c.offer, paid = staffPays(mySchool());
  if (seededRandom(hashSeed(`${SEASON.world}:${staffYearNow()}:${staffName(c)}:${o.id}`))() >= o.stay) { T[role] = null; return `${staffName(c)} thanked you, and left for the ${jobName(o.id)}.`; }
  delete c.offer;
  if (!paid) return `${staffName(c)} is staying with you.`;
  c.pay = o.pay; c.ct = Math.max(2, staffRenewYears(c));
  return `${staffName(c)} is staying, for ${CT_WORDS(c.ct)} at ${moneyText(c.pay)} a year.`;
}
function staffGoes(role) {
  const T = myStaff(), c = T && staffOpen() ? T[role] : null;
  if (!c || !c.offer) return "";
  T[role] = null;
  return `${staffName(c)} left for the ${jobName(c.offer.id)}. If you don't hire somebody by week 1, your staff does.`;
}

/* ---------- The end of the season ---------- */
// Each coordinator gets a year better (young ones the most), and a good one, at a winning program, may
// leave to be a head coach, or have an offer from a bigger program. Called once, with the season's
// review (jobs.js): pct: your winning percentage, g: the season's grade.
function staffYear(pct, g0, fired, champ) {
  if (!iRun()) { if (CAREER) CAREER.staff = null; return; }
  const T = myStaff(), s = mySchool();
  if (!T || T.yr === SEASON.year) return;
  T.yr = SEASON.year; T.log = []; T.pool = null; T.prev = null;
  T.stretch = levelOf(s.cls) === "pro" ? 0 : stretchFor(pct, g0 || 0, fired, champ);
  // A year off every contract, and off what's owed to the ones you let go
  T.dead = (T.dead || []).map(d => Object.assign(d, { ct: d.ct - 1 })).filter(d => d.ct > 0);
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
    // Wanted elsewhere: the better he is for the level and the more you won. About a third of the time as
    // a head coach (always, in the pros)
    const wanted = g.f() < clamp(.05 + .016 * (was - staffBase(s.cls)) + .35 * Math.max(0, pct - .6), .03, .4) * (isPro(s.cls) ? .6 : 1), hc = isPro(s.cls) || g.f() < .35;
    if (wanted && hc) { T.log.push(`${staffName(c)}, your ${title}, left to be a head coach.`); T[role] = null; return; }
    if (up.length) T.log.push(`${staffName(c)} got better: ${andList(up)}.`);
    if (c.pay) { c.ct = Math.max(0, c.ct - 1); if (!c.ct) T.log.push(`${staffName(c)}'s contract is up.`); }
    const o = wanted ? staffOffer(g, c, s) : null;
    if (o) { c.offer = o; T.log.push(`The ${jobName(o.id)} want ${staffName(c)} as their ${title}.`); }
  });
}

/* ---------- Hiring ---------- */
// Six candidates for each job, the same ones all offseason. The better he is for the level, the more he
// wants: your reputation and the program's tradition, half and half. Two will always come. In the pros
// it's the roster instead of tradition: where it stands in the league today, from 0 (the worst) to 100.
function rosterStand(s) {
  const str = x => x.rating ? x.rating.off + x.rating.def : 0, all = Object.keys(SEASON.schools).map(id => SEASON.schools[id]).filter(x => x !== s), mine = schoolRating(s);
  return Math.round(100 * all.filter(x => str(x) < mine.off + mine.def).length / Math.max(1, all.length));
}
const staffAppeal = () => { const s = mySchool(); return .5 * myRep() + .5 * (isPro(s.cls) ? rosterStand(s) : s.trad == null ? 50 : s.trad); };
function staffPool(T, role) {
  const key = `${T.sid}:${staffYearNow()}`, s = mySchool();
  if (!T.pool || T.pool.key !== key) {
    const g = dice(hashSeed(`${SEASON.world}:${key}:pool`));
    T.pool = { key, oc: [], dc: [] };
    STAFF_ROLES.forEach(r => {
      const list = [];
      for (let i = 0; i < STAFF_POOL; i++) {
        const c = genStaff(g, r, s, i < 2 ? 5 : 0);
        c.ct = staffPays(s) ? staffTerm(g) : 0;
        c.want = clamp(Math.round(22 + 4 * (staffValue(c) - staffBase(s.cls)) + g.n(0, 8)), 0, 95);
        list.push(c);
      }
      list.sort((a, b) => staffValue(b) - staffValue(a));
      list.slice(-2).forEach(c => { c.want = 0; if (staffCapped(s)) c.pay = Math.min(c.pay, staffRange(s)[0]); });
      T.pool[r] = list;
    });
  }
  T.pool[role].forEach(c => { if (c.ct == null) c.ct = staffPays(s) ? 2 : 0; });
  return T.pool[role];
}
const staffWilling = c => staffAppeal() >= c.want;
const staffCan = (T, role, c) => staffWilling(c) && staffFitsNew(T, role, c.pay);
function staffTake(T, role, c) {
  T.pool[role] = T.pool[role].filter(x => x !== c);
  const was = T[role];
  if (was) staffLetGo(T, was);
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
  const owed = staffLetGo(T, c), yrs = c.ct;
  T[role] = null;
  return `You let ${staffName(c)} go.${owed ? ` The buyout is ${moneyText(owed)} a year for ${CT_WORDS(yrs)}.` : ""} If you don't hire somebody by week 1, your staff does.`;
}
// An offer nobody answered by week 1
function staffAutoOffer(T, role) {
  const c = T[role], id = c.offer.id;
  if (offerCan(T, role)) T.log.push(`${staffPays(mySchool()) ? "Your staff matched the offer. " : ""}${staffAnswer(T, role)}`);
  else { T[role] = null; T.log.push(`${staffName(c)} left for the ${jobName(id)}: the budget couldn't match the offer.`); }
}
// A contract nobody settled by week 1: your staff renews it if the budget allows
function staffAutoRenew(T, role) {
  const c = T[role], pay = staffRenewPay(c), fits = staffFitsKeep(T, role, pay);
  if (fits) { c.pay = pay; c.ct = staffRenewYears(c); T.log.push(`${staffName(c)}'s contract was up, so your staff renewed it: ${CT_WORDS(c.ct)} at ${moneyText(pay)} a year.`); }
  else { T[role] = null; T.log.push(`${staffName(c)} left: the budget couldn't cover a new contract.`); }
}
function staffAutoHire(T, role) {
  // (with every candidate hired and let go already, somebody new at the lowest salary)
  const list = staffPool(T, role), s = mySchool();
  let c = list.find(x => staffCan(T, role, x)) || list[list.length - 1];
  if (!c) { c = genStaff(dice(newSeed()), role, s, -3); c.ct = staffPays(s) ? 1 : 0; c.pay = staffPays(s) ? staffRange(s)[0] : 0; }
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
  if (!staffFitsNew(T, role, pay)) return "";
  const yes = seededRandom(hashSeed(`${SEASON.world}:${P.from}:${T.sid}:${role}:follow`))() < clamp(.45 + .06 * c.yrs + .008 * diff, .15, .95);
  P.said[role] = yes ? "yes" : "no";
  if (!yes) return `${staffName(c)} is staying put.`;
  const was = T[role];
  if (was) staffLetGo(T, was);
  c.pay = pay; c.ct = staffPays(mySchool()) ? staffRenewYears(c) : 0; T[role] = c; P[role] = null;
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
  return { sgm: T.oc.gm, scp: { off: cp("oc"), def: cp("dc") }, snm: { off: staffName(T.oc), def: staffName(T.dc) }, hand: clone(myDuty()) };
}
