// Friday to Sunday: the coach's life (Milestone 15). The skill tree, negotiating contracts with
// incentives, your money, houses and cars and what you do at home, and in college the facilities and
// the stadium you pitch to the athletic director.
"use strict";

/* ---------- The skill tree ---------- */
// Seven branches of five skills, bought in order. The old perks keep their ids (and what they do); the
// new skills are wired in where they act (engine.js perkEdge, media.js weekEdges, and the rest).
Object.assign(PERKS, {
  rzd: { name: "Red zone wall", desc: "Your defense plays sharper inside your own 20." },
  d3: { name: "Get off the field", desc: "Your defense plays sharper on third and fourth down." },
  closer: { name: "Closer", desc: "College recruiting: your commitments flip away half as easily, and other programs' commitments flip to you more easily." },
  portal: { name: "Portal hunter", desc: "Players in the transfer portal are more willing to come to you." },
  str: { name: "Strength program", desc: "Your players grow 20 percent more over the summer." },
  teach: { name: "Teacher", desc: "Every position group grows 8 percent faster in practice." },
  pro: { name: "Pro factory", desc: "Pro teams grade the players you coached a little higher in the draft." },
  pc: { name: "Player's coach", desc: "Fewer of your players quit or enter the transfer portal." },
  host: { name: "Host", desc: "Team dinners, booster parties and recruits' visits at your home do half again as much." },
  big: { name: "Big-game coach", desc: "An edge in rivalry games and the playoffs." },
  cult: { name: "Culture builder", desc: "From your third season at a school, your team plays a little above its ratings." },
  g4: { name: "Fourth-down read", desc: "Your offense plays sharper on fourth down." },
  half: { name: "Halftime adjuster", desc: "Behind in the second half, your team plays sharper." },
  two: { name: "Two-minute drill", desc: "Your offense plays sharper in the last two minutes of each half." },
  sit: { name: "Situational master", desc: "Your offense plays sharper on third down and inside the 20." },
  fund: { name: "Fundraiser", desc: "Booster giving brings in 10 percent more." },
  face: { name: "Face of the town", desc: "Your boosters' enthusiasm climbs a little every season." },
  plan: { name: "Facilities planner", desc: "Facility upgrades and projects cost 15 percent less." },
  donor: { name: "Donor whisperer", desc: "Donor campaigns raise money 25 percent faster." },
  adf: { name: "The AD's favorite", desc: "A bad season costs you a quarter less job security." }
});
const TREE = [["off", "Offense", ["skill", "qbw", "offg", "disg", "trick"]], ["def", "Defense", ["dbs", "blitz", "defm", "rzd", "d3"]],
  ["rct", "Recruiting", ["rec", "rcr", "closer", "portal", "tev"]], ["dev", "Player development", ["linew", "str", "inst", "teach", "pro"]],
  ["lead", "Motivation and leadership", ["motv", "pc", "host", "big", "cult"]], ["gm", "Game management", ["film", "g4", "half", "two", "sit"]],
  ["pbd", "Program building", ["fund", "face", "plan", "donor", "adf"]]];
const TREE_COST = [150, 200, 250, 300, 400];
// Every skill's cost from its place in its branch; the list God mode and the coach screen go through
TREE.forEach(([, , ids]) => ids.forEach((k, i) => { PERKS[k].cost = TREE_COST[i]; PERKS[k].tier = i; }));
PERK_IDS.length = 0; TREE.forEach(([, , ids]) => PERK_IDS.push(...ids));
const branchOf = k => TREE.find(b => b[2].includes(k));
// What a skill waits on: the one before it in its branch
function skillNeeds(c, k) { const b = branchOf(k), i = b ? b[2].indexOf(k) : 0; return i > 0 && !coachHas(c, b[2][i - 1]) ? b[2][i - 1] : null; }
// "A Recruiter": the branch with the most skills learned
const STYLE_NAMES = { off: "An offensive mind", def: "A defensive mind", rct: "A recruiter", dev: "A teacher", lead: "A leader", gm: "A game manager", pbd: "A program builder" };
function coachStyle(c) {
  let best = null, n = 0;
  TREE.forEach(([id, , ids]) => { const k = ids.filter(x => coachHas(c, x)).length; if (k > n) { n = k; best = id; } });
  return best ? STYLE_NAMES[best] : "";
}
// Older saves: the perks come off, and the XP spent on them comes back to spend (CAREER.tree)
function treeUpgrade() {
  if (!CAREER || !CAREER.coach || CAREER.tree) return;
  const c = CAREER.coach, back = (c.perks || []).reduce((t, k) => t + (OLD_PERK_COST[k] || 0), 0);
  if (back) { CAREER.xp = (CAREER.xp || 0) + back; CAREER.treeBack = back; }
  if (c.perks && c.perks.length) c.perks = [];
  CAREER.tree = 1;
}
const OLD_PERK_COST = { qbw: 180, linew: 180, skill: 180, dbs: 180, offg: 250, defm: 250, blitz: 200, film: 200, disg: 150, trick: 150, motv: 200, inst: 200, rec: 150, rcr: 200, tev: 200 };
// Edges on the snap from the new skills (engine.js perkEdge): offense o, defense d
const SK_EDGE = .04;
function skillEdge(o, d) {
  let e = 0;
  const red = S.spot >= 80, late = (S.quarter === 2 || S.quarter === 4) && S.clock <= 120, behind = t => S.quarter >= 3 && S.teams[t].score < S.teams[1 - t].score;
  if (hasPerk(o, "g4") && S.down === 4) e += SK_EDGE;
  if (hasPerk(o, "two") && late) e += SK_EDGE;
  if (hasPerk(o, "sit") && (S.down === 3 || red)) e += SK_EDGE;
  if (hasPerk(o, "half") && behind(o)) e += SK_EDGE * .75;
  if (hasPerk(d, "rzd") && red) e -= SK_EDGE;
  if (hasPerk(d, "d3") && S.down >= 3) e -= SK_EDGE;
  if (hasPerk(d, "half") && behind(d)) e -= SK_EDGE * .75;
  return e;
}

/* ---------- Contracts: negotiating an offer ---------- */
// On an offer you can ask for more salary, more years, a bigger buyout or incentives: up to three asks.
// The school's patience (2 to 4 asks, more when it's keen on you and for a big reputation) shows in
// words; past it, the offer is pulled. SEASON.market.neg: { pay, yrs, bo, inc, used, pat }
const NEG_PAY = .1, NEG_ASKS = 3;
function negOf(M) {
  if (!M || !M.offer) return null;
  if (!M.neg || M.neg.id !== M.offer) {
    const keen = { high: 2, good: 1 }[interestInJob(M.offer)] || 0, g = seededRandom(hashSeed(`${SEASON.seed}:${M.offer}:patience`))();
    M.neg = { id: M.offer, pay: 0, yrs: 0, bo: 0, inc: 0, used: 0, pat: 1 + keen + (g < .5 ? 1 : 0) + (myRep() >= 70 ? 1 : 0) };
  }
  return M.neg;
}
const patWord = N => N.pat - N.used >= 2 ? "plenty of room" : N.pat - N.used === 1 ? "getting tight" : "this is their last offer";
// Asking for more: "ok", "pulled" or "" (nothing left to ask for)
function negAsk(what) {
  const M = SEASON.market, N = negOf(M);
  if (!N || M.counter || M.fallback === M.offer || N.used >= NEG_ASKS || !["pay", "yrs", "bo", "inc"].includes(what) || (what === "inc" && N.inc)) return "";
  if (N.used >= N.pat) { M.tried[M.offer] = "pulled"; M.offer = null; M.neg = null; checkFallback(); return "pulled"; }
  N.used++;
  if (what === "inc") N.inc = 1; else N[what]++;
  return "ok";
}
// Once you take the job (jobs.js answerOffer): the terms you won
function applyTerms(N) {
  const J = CAREER && CAREER.job;
  if (!J || !N) return;
  if (N.pay) J.pay = Math.round(J.pay * (1 + NEG_PAY * N.pay) / 100) * 100;
  if (N.yrs && J.yrs != null) J.yrs += N.yrs;
  if (N.bo) J.bo = 1 + .25 * N.bo;
  if (N.inc) J.inc = 1;
}
function termsText(N) {
  if (!N) return "";
  const bits = [N.pay ? `${N.pay * 10} percent more salary` : "", N.yrs ? `${plural(N.yrs, "more year")}` : "", N.bo ? "a bigger buyout" : "", N.inc ? "incentives" : ""].filter(Boolean);
  return bits.length ? `You've asked for ${andList(bits)}.` : "";
}
// Incentives, paid at the season's end: wins and titles, by level (a share of salary in college and the pros)
function incentivesFor(entry, J) {
  if (!J || !J.inc || !entry) return 0;
  const lv = J.lvl === "col" ? "col" : J.lvl === "pro" ? "pro" : "hs", pay = J.pay || 0, w = entry.w || 0;
  if (lv === "hs") return w * 200 + (entry.dt ? 1000 : 0) + (entry.ch ? 3000 : 0) + (entry.pw || 0) * 500;
  if (lv === "col") return Math.round((w * .005 + (entry.dt ? .05 : 0) + ((entry.po || 0) ? .03 : 0) + (entry.ch ? .1 : 0)) * pay / 1000) * 1000;
  return Math.round(((entry.pw || 0) * .05 + (entry.ch ? .1 : 0)) * pay / 1000) * 1000;
}

/* ---------- Your money ---------- */
// The account is your career earnings less what you've spent (money.js myCash). Each season's end adds
// your salary (and a teacher's salary in high school) and incentives, and takes out living costs and
// taxes, house and car payments and upkeep; savings earn 3 percent. CAREER.life: { home, car, log }
const TEACH_PAY = { "1A": 42000, "2A": 45000, "3A": 48000, "4A": 52000, "5A": 56000, "6A": 60000 };
const SAVE_RATE = .03;
const lifeOf = () => CAREER.life || (CAREER.life = { home: { t: 0 }, car: { t: 0 }, log: [] });
// How expensive a town is: high school towns are cheapest, the pros the most
function townMul(cls) { return cls === "PRO" ? 4 : { P4: 3, G5: 2, FCS: 1.5, D2: 1.2, D3: 1.2 }[cls] || 1; }
const HOMES = [["apartment", "An apartment", 0], ["starter", "A starter home", 150000], ["family", "A family home", 280000], ["big", "A big home", 550000], ["mansion", "A mansion", 1300000]];
const CARS = [["used", "A used car", 8000], ["sedan", "A new sedan", 32000], ["truck", "A pickup truck or SUV", 58000], ["lux", "A luxury car", 115000], ["exotic", "An exotic sports car", 320000]];
const homePrice = (t, cls) => Math.round(HOMES[t][2] * townMul(cls) / 1000) * 1000;
const rentOf = cls => Math.round(14000 * townMul(cls) / 100) * 100;
const MORT_RATE = .065, MORT_PAY = .105, HOME_UPKEEP = .015, CAR_UPKEEP = .08, SELL_COST = .06;
function livingCost(J) {
  const pay = (J && J.pay) || 0;
  return J && (J.lvl === "col" || J.lvl === "pro") ? Math.round((40000 + pay * .38) / 100) * 100 : 36000;
}
function netWorth() {
  const L = lifeOf(), h = L.home, c = L.car;
  return myCash() + (h.t ? (h.val || h.price) - (h.owe || 0) : 0) + (c.t ? Math.round(CARS[c.t][2] * Math.pow(.85, Math.max(0, (SEASON.year || 0) - (c.y || 0)))) : 0);
}
// Moving to another job sells the house (what it's worth, give or take, less selling costs)
function settleHome() {
  const L = lifeOf(), h = L.home;
  if (!h.t || !SEASON || !SEASON.myId || h.sid === SEASON.myId) return "";
  const g = seededRandom(hashSeed(`${h.sid}:${SEASON.year}:sale`))(), val = Math.round((h.val || h.price) * (.95 + g * .1) / 1000) * 1000, net = Math.round(val * (1 - SELL_COST)) - (h.owe || 0);
  CAREER.earned = (CAREER.earned || 0) + Math.max(0, net); if (net < 0) CAREER.spent = (CAREER.spent || 0) - net;
  const say = `You sold your home for ${moneyText(val)}${h.owe ? ` and paid off the mortgage` : ""}: ${net >= 0 ? `${moneyText(net)} back` : `${moneyText(-net)} short`}.`;
  L.home = { t: 0 }; L.log.push([SEASON.year, say]);
  return say;
}
// The season's books (jobs.js yearEndReview): returns the lines for the account's log
function seasonBooks(entry) {
  if (!CAREER || !CAREER.job || !SEASON.myId) return [];
  settleHome();
  const L = lifeOf(), J = CAREER.job, s = mySchool(), cls = s.cls, out = [];
  const teach = !J.lvl || J.lvl === "hs" ? TEACH_PAY[cls] || 0 : 0, inc = incentivesFor(entry, J);
  let spend = livingCost(J);
  if (teach) CAREER.earned = (CAREER.earned || 0) + teach;
  if (inc) CAREER.earned += inc;
  const h = L.home;
  if (!h.t) spend += rentOf(cls);
  else {
    spend += Math.round((h.val || h.price) * HOME_UPKEEP);
    if (h.owe > 0) { const pay = Math.min(h.owe * (1 + MORT_RATE), Math.round(h.price * .8 * MORT_PAY)); spend += pay; h.owe = Math.max(0, Math.round(h.owe * (1 + MORT_RATE) - pay)); }
    h.val = Math.round((h.val || h.price) * 1.03 / 1000) * 1000;
  }
  if (L.car.t) spend += Math.round(CARS[L.car.t][2] * CAR_UPKEEP);
  const interest = Math.round(myCash() * SAVE_RATE);
  CAREER.earned += interest;
  CAREER.spent = (CAREER.spent || 0) + spend;
  out.push(`${SEASON.year}: ${teach ? `teaching ${moneyText(teach)}, ` : ""}${inc ? `incentives ${moneyText(inc)}, ` : ""}interest ${moneyText(interest)}; living, taxes, home and car ${moneyText(spend)}.`);
  // Short of money: the car goes, then the house
  while (myCash() <= 0 && (L.car.t || L.home.t)) {
    if (L.car.t) { const v = Math.round(CARS[L.car.t][2] * .5); CAREER.earned += v; out.push(`Short of money: you sold your car for ${moneyText(v)}.`); L.car = { t: 0 }; }
    else { const v = Math.round((L.home.val || L.home.price) * (1 - SELL_COST)) - (L.home.owe || 0); CAREER.earned += Math.max(0, v); out.push(`Short of money: you sold your home.`); L.home = { t: 0 }; }
  }
  // A nice car impresses the boosters a little each season
  if (L.car.t >= 3 && s.bst != null) s.bst = clamp(boostersOf(s) + .5 * (L.car.t - 2), 0, 100);
  L.log = L.log.concat(out.map(t => [SEASON.year, t])).slice(-30);
  return out;
}
// Buying: outright, or with a mortgage (20 percent down)
function buyHome(t, mort) {
  const L = lifeOf();
  if (!SEASON.myId || !(t >= 1 && t < HOMES.length) || L.home.t === t) return "";
  settleHome();
  const cls = mySchool().cls, price = homePrice(t, cls), down = mort ? Math.round(price * .2) : price;
  if (myCash() < down) return `${HOMES[t][1]} here costs ${moneyText(price)}. You need ${moneyText(down)}${mort ? " down" : ""}, and you have ${moneyText(myCash())}.`;
  if (L.home.t) { const old = L.home, v = Math.round((old.val || old.price) * (1 - SELL_COST)) - (old.owe || 0); CAREER.earned += Math.max(0, v); }
  CAREER.spent = (CAREER.spent || 0) + down;
  L.home = { t, price, val: price, owe: price - down, sid: SEASON.myId, y: SEASON.year };
  return `${HOMES[t][1]} is yours: ${moneyText(price)}${mort ? `, ${moneyText(down)} down and a mortgage` : ""}. ${moneyText(myCash())} left.`;
}
function sellHome() {
  const L = lifeOf();
  if (!L.home.t) return "";
  const h = L.home, v = Math.round((h.val || h.price) * (1 - SELL_COST)) - (h.owe || 0);
  CAREER.earned += Math.max(0, v); if (v < 0) CAREER.spent = (CAREER.spent || 0) - v;
  L.home = { t: 0 };
  return `Sold: ${v >= 0 ? `${moneyText(v)} back after the mortgage and costs` : `you paid ${moneyText(-v)} to get out`}. You rent an apartment now.`;
}
function buyCar(t) {
  const L = lifeOf();
  if (!(t >= 0 && t < CARS.length) || L.car.t === t) return "";
  const trade = L.car.t ? Math.round(CARS[L.car.t][2] * .5) : 0, price = CARS[t][2];
  if (myCash() + trade < price) return `${CARS[t][1]} costs ${moneyText(price)}${trade ? `, less ${moneyText(trade)} for yours` : ""}. You have ${moneyText(myCash())}.`;
  CAREER.spent = (CAREER.spent || 0) + price - trade;
  L.car = { t, y: SEASON.year };
  return `${CARS[t][1]} is yours. ${moneyText(myCash())} left.`;
}
// A first-impression edge with recruits for a nicer car (crecruit.js myAppeal)
const carEdge = () => CAREER && CAREER.life && CAREER.life.car.t >= 2 ? (CAREER.life.car.t - 1) * .6 : 0;

/* ---------- At home ---------- */
// Each once a season, each costing money: a preseason team dinner (a family home or bigger: practice
// grows players faster through camp), a booster party (a big home or bigger: boosters), and hosting
// recruits on their visits (college, a big home or bigger: visits count more). Host does half again as much.
const HOME_EVENTS = { dinner: ["Preseason team dinner", 2, 1500], party: ["Booster party", 3, 6000], visits: ["Host recruits' visits", 3, 4000] };
const hostMul = () => (coachHas(CAREER.coach, "host") ? 1.5 : 1);
function eventOpen(k) {
  const L = lifeOf(), E = HOME_EVENTS[k];
  if (!E || !SEASON.myId || L.home.t < E[1] || L.home.sid !== SEASON.myId) return false;
  if (k === "dinner") return SEASON.phase === "preseason" || (SEASON.phase === "offseason" && marketClosed() && !leavingSchool());
  if (k === "visits") return SEASON.lvl === "col" && ["preseason", "regular"].includes(SEASON.phase);
  return SEASON.phase !== "pick";
}
const eventDone = k => ((CAREER.life && CAREER.life.ev) || {})[k] === eventYear();
const eventYear = () => SEASON.phase === "offseason" ? SEASON.year + 1 : SEASON.year;
function holdEvent(k) {
  if (!eventOpen(k) || eventDone(k)) return "";
  const L = lifeOf(), E = HOME_EVENTS[k], cost = Math.round(E[2] * townMul(mySchool().cls));
  if (myCash() < cost) return `It costs ${moneyText(cost)}; you have ${moneyText(myCash())}.`;
  CAREER.spent = (CAREER.spent || 0) + cost;
  (L.ev = L.ev || {})[k] = eventYear();
  const s = mySchool(), size = L.home.t >= 4 ? 1.5 : 1;
  if (k === "party") { if (s.bst != null) s.bst = clamp(boostersOf(s) + 3 * hostMul() * size, 0, 100); return `The boosters had a great night. ${boostText(boostersOf(s))}`; }
  if (k === "dinner") return `The whole team came over. They'll practice a little sharper through camp.`;
  return `Recruits who visit this season come to your home too. Their visits count more.`;
}
// The team dinner's lift to growth in camp (coach.js unitGrowMul)
const dinnerMul = () => (CAREER && CAREER.life && SEASON && inCamp() && (CAREER.life.ev || {}).dinner === SEASON.year ? 1 + .08 * hostMul() * (CAREER.life.home.t >= 4 ? 1.5 : 1) : 1);
// Extra interest from a visit to your home (crecruit.js recWeek)
const homeVisitBonus = () => (CAREER && CAREER.life && SEASON && (CAREER.life.ev || {}).visits === SEASON.year ? Math.round(3 * hostMul()) : 0);

/* ---------- College: facilities and the stadium ---------- */
// Three more facilities for college programs (s.fac2: indoor practice facility, recovery center,
// recruiting lounge, 1 to 5) and the stadium (s.std: capacity and five parts, 1 to 5). Computer programs
// keep theirs from their level and tradition; yours change only through projects you pitch to the
// athletic director: one a year, paid by a donor campaign, built over one offseason (two for an
// expansion or a new stadium).
const FAC2 = [["ind", "Indoor practice facility", "Practice goes on whatever the weather, and plays install a little faster."], ["recv", "Recovery center", "Injured players heal faster."], ["lng", "Recruiting lounge", "Official visits count more."]];
const STD_PARTS = [["su", "Suites"], ["ss", "Student section"], ["vb", "Video board"], ["li", "Lights"], ["sf", "Playing surface"]];
const STD_CAP = { D3: [2500, 8000], D2: [5000, 15000], FCS: [10000, 25000], G5: [25000, 50000], P4: [55000, 100000] };
const PROJ_SCALE = { D3: .05, D2: .1, FCS: .25, G5: .6, P4: 1.5 };
function fac2Of(s) {
  if (!s.fac2) { const g = dice(hashSeed(`${s.seed}:${s.id}:fac2`)), b = 1.5 + ({ P4: 2.2, G5: 1.4, FCS: .8, D2: .4, D3: 0 }[s.cls] || 0) + ((s.trad || 50) - 50) / 40; s.fac2 = FAC2.map(() => clamp(Math.round(b + g.n(0, .7)), 1, 5)); }
  return s.fac2;
}
function stdOf(s) {
  if (!s.std) {
    const g = dice(hashSeed(`${s.seed}:${s.id}:std`)), [lo, hi] = STD_CAP[s.cls] || [5000, 10000], k = clamp(((s.trad || 50) - 20) / 70 + g.n(0, .12), 0, 1), b = 1.5 + ({ P4: 2.2, G5: 1.4, FCS: .8, D2: .4, D3: 0 }[s.cls] || 0);
    s.std = { cap: Math.round((lo + (hi - lo) * k) / 500) * 500, p: STD_PARTS.map(() => clamp(Math.round(b + g.n(0, .7)), 1, 5)), fill: .75, name: "" };
  }
  return s.std;
}
const stdScore = s => { const d = stdOf(s); return d.p.reduce((a, b) => a + b, 0) / d.p.length; };
// (only your own program's count: a computer program's are never built, to keep the save small)
const mineCol = s => !!(s && SEASON && s.id === SEASON.myId && isCollege(s.cls));
const fac2Lv = (s, id) => (mineCol(s) ? fac2Of(s)[FAC2.findIndex(x => x[0] === id)] : 3);
// Effects: install (practice.js), healing (practice.js healSchool), visits (crecruit.js), the crowd
// (media.js weekEdges), recruiting appeal (crecruit.js myAppeal) and the football budget (crecruit.js playerMoney)
const installMul = s => (mineCol(s) ? 1 + .04 * (fac2Lv(s, "ind") - 3) : 1);
const healMul = s => (mineCol(s) ? 1 + .12 * (fac2Lv(s, "recv") - 3) : 1);
const loungeBonus = s => (mineCol(s) ? fac2Lv(s, "lng") - 3 : 0);
const crowdEdge = s => (mineCol(s) ? .006 * ((stdOf(s).p[1] - 3) + 3 * (stdOf(s).fill - .75)) : 0);
const stadiumAppeal = s => (mineCol(s) ? (stdScore(s) - 3) * 1.5 + (fac2Of(s).reduce((a, b) => a + b, 0) / 3 - 3) : 0);
const TICKET = { D3: 8, D2: 12, FCS: 20, G5: 35, P4: 70 };
const gateOf = s => Math.round(stdOf(s).cap * stdOf(s).fill * (TICKET[s.cls] || 10) * (1 + .05 * (stdScore(s) - 3)) * 6 / 1000) * 1000;
// Ten percent of the gate, over a typical stadium's, goes to the football budget
const stadiumMoney = s => (mineCol(s) ? Math.max(0, Math.round((gateOf(s) - (STD_CAP[s.cls] || [0, 0])[0] * .75 * (TICKET[s.cls] || 10) * 6) * .1 / 5000) * 5000) : 0);
// A home game's crowd: the fill moves with winning, rivals and last season's
function homeCrowd(gm) {
  const s = mySchool();
  if (!isCollege(s.cls) || gm.h !== s.id || gm.neutral) return null;
  const d = stdOf(s), r = colRecord(s.id, weeksDone()), wp = r.w + r.l ? r.w / (r.w + r.l) : .5;
  const fill = clamp(.45 + .35 * wp + (rvTag(gm) ? .1 : 0) + .15 * (d.fill - .75) + .03 * (stdScore(s) - 3) + .002 * ((s.trad || 50) - 50), .3, 1);
  d.fills = (d.fills || []).concat([fill]).slice(-6);
  return Math.round(d.cap * fill / 10) * 10;
}
// The season's average fill, kept for next season (jobs.js year end)
function crowdYearEnd(s) { const d = s && s.std; if (d && d.fills && d.fills.length) { d.fill = Math.round(d.fills.reduce((a, b) => a + b, 0) / d.fills.length * 100) / 100; d.fills = []; } }
// Projects: { k: "fac2:ind" | "fac:weight" | "std:ss" | "cap" | "new", goal, raised, y, st: "campaign" | "building", left }
const PROJECTS = () => FAC2.map(([id, nm]) => [`fac2:${id}`, nm]).concat(FACILITIES.map(([id, nm]) => [`fac:${id}`, nm]), STD_PARTS.map(([id, nm]) => [`std:${id}`, `The stadium's ${nm.toLowerCase()}`]), [["cap", "Stadium expansion"], ["new", "A new stadium"]]);
function projectCost(s, k) {
  const sc = PROJ_SCALE[s.cls] || .1, plan = coachHas(CAREER.coach, "plan") ? .85 : 1;
  let lv = 3;
  if (k.startsWith("fac2:")) lv = fac2Lv(s, k.slice(5));
  else if (k.startsWith("fac:")) lv = facLv(s, k.slice(4));
  else if (k.startsWith("std:")) lv = stdOf(s).p[STD_PARTS.findIndex(x => x[0] === k.slice(4))];
  const base = k === "cap" ? 40e6 : k === "new" ? 160e6 : 4e6 * (lv + 1);
  return Math.round(base * sc * plan / 50000) * 50000;
}
function projectMaxed(s, k) {
  if (k === "cap") return stdOf(s).cap >= (STD_CAP[s.cls] || [0, 0])[1] * 1.15;
  if (k === "new") return stdScore(s) >= 4.6;
  if (k.startsWith("fac2:")) return fac2Lv(s, k.slice(5)) >= 5;
  if (k.startsWith("fac:")) return facLv(s, k.slice(4)) >= 5;
  return stdOf(s).p[STD_PARTS.findIndex(x => x[0] === k.slice(4))] >= 5;
}
// Pitching to the athletic director, once an offseason: yes more often with a good reputation, recent wins
// and keen boosters, and he says why when it's no
function pitchProject(k) {
  const s = mySchool();
  if (!isCollege(s.cls) || coordRole() || SEASON.phase !== "offseason" || leavingSchool() || !PROJECTS().some(x => x[0] === k) || projectMaxed(s, k)) return "";
  if (s.proj && s.proj.st) return "You already have a project under way. One at a time.";
  if (SEASON.pitched === SEASON.year) return "You've already pitched a project this offseason.";
  SEASON.pitched = SEASON.year;
  const last = (CAREER.seasons || []).slice(-1)[0] || {}, rep = CAREER.crep || 0, b = boostersOf(s);
  const odds = clamp(.25 + rep / 250 + (b - 50) / 150 + ((last.w || 0) - (last.l || 0)) * .03 + (last.g || 0) * .05, .1, .9);
  const roll = seededRandom(hashSeed(`${s.id}:${SEASON.year}:${k}:pitch`))();
  const nm = PROJECTS().find(x => x[0] === k)[1];
  if (roll >= odds) {
    const why = rep < 40 ? "he wants to see you build your name first" : b < 45 ? "the boosters aren't excited enough to pay for it" : (last.w || 0) <= (last.l || 0) ? "he wants to see more wins first" : "the money isn't there this year";
    return `The athletic director said no to the ${nm.toLowerCase()}: ${why}. Try again next offseason.`;
  }
  const goal = projectCost(s, k);
  s.proj = { k, goal, raised: 0, y: SEASON.year, st: "campaign", left: k === "cap" || k === "new" ? 2 : 1 };
  return `Approved: the ${nm.toLowerCase()}. The donor campaign's goal is ${moneyText(goal)}.`;
}
// Each season's end (jobs.js): the campaign raises money; a funded project builds, then opens
function projectYear(s) {
  const P = s && s.proj;
  if (!P || !P.st) return "";
  const nm = PROJECTS().find(x => x[0] === P.k)[1].toLowerCase();
  if (P.st === "campaign") {
    const last = (CAREER.seasons || []).slice(-1)[0] || {};
    const k = (.3 + .25 * (boostersOf(s) - 50) / 50 + .02 * ((last.w || 0) - (last.l || 0)) + .002 * ((CAREER.coach.pbd || 40) - 40) + (eventDone("party") ? .05 * hostMul() : 0)) * (coachHas(CAREER.coach, "donor") ? 1.25 : 1);
    P.raised = Math.min(P.goal, P.raised + Math.round(P.goal * clamp(k, .08, .8) / 10000) * 10000);
    if (P.raised < P.goal) return `The ${nm} campaign has raised ${moneyText(P.raised)} of ${moneyText(P.goal)}.`;
    P.st = "building";
    if (P.k === "cap" || P.k === "new") stdOf(s).building = 1;
    return `The ${nm} is fully funded. Building starts this offseason.`;
  }
  P.left--;
  if (P.left > 0) return `The ${nm} is still being built.`;
  const d = stdOf(s);
  if (P.k.startsWith("fac2:")) fac2Of(s)[FAC2.findIndex(x => x[0] === P.k.slice(5))]++;
  else if (P.k.startsWith("fac:")) facOf(s)[FAC_IDS.indexOf(P.k.slice(4))]++;
  else if (P.k.startsWith("std:")) d.p[STD_PARTS.findIndex(x => x[0] === P.k.slice(4))]++;
  else if (P.k === "cap") d.cap = Math.round(d.cap * 1.15 / 500) * 500;
  else if (P.k === "new") { d.cap = Math.max(d.cap, Math.round((STD_CAP[s.cls] || [0, 10000])[1] / 500) * 500); d.p = d.p.map(x => Math.max(x, 4)); }
  delete d.building;
  s.proj = null;
  return `The ${nm} is open.${P.k === "new" ? " Name it on the facilities screen." : ""}`;
}
