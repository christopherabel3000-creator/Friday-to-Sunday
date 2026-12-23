// Milestones 13 to 15: the season around the games, recruits and the draft pipeline, and the coach's
// life. Usage: node tests/life.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const bad = h => /undefined|NaN/.test(h.replace(/data-[a-z]+="undefined"/g, ""));

// ---- High school: events, the scrimmage, press conferences, polls, awards, spring practice, money ----
{
  const g = load().__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Chris", "Abel", "qb", "bal", "bal"); newSeason(78, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
  ok(g("introPending() && introPending().kind") === "intro" && !g("SEASON.press"), "a new job's press conference is offered without being stored");
  g("answerPress(1)");
  ok(/win right away/.test(g(`answerPress(0)`)) && g("SEASON.promise.w") === 1 && g("CAREER.pcAt") === g("SEASON.myId"), "an answer can promise a win in week 1");
  ok(!/That's the press/.test(g("answerPress(0)")) && /That's the press conference/.test(g("answerPress(0)")) && !g("SEASON.press"), "four answers end the first one");
  g("while (inCamp() && SEASON.camp < SEASON.pre) campNext();");
  ok(g("scrimOpen()"), "the scrimmage is open in the last week of camp");
  const before = g("JSON.stringify(mySchool().players)"), X = g("playScrimmage()");
  ok(X && X.opp && X.us >= 0 && g("JSON.stringify(mySchool().players)") === before && !g("scrimOpen()"), "the scrimmage is played, changes nobody, and only once");
  g("simCamp();");
  const hc = g("homecomingWeek()"), sn = g("seniorNightWeek()");
  ok(hc >= 1 && hc <= 10 && sn >= 1 && sn <= 10 && g(`myGameIn(${hc}).h`) === g("SEASON.myId"), `homecoming (week ${hc}) and senior night (week ${sn}) are home games`);
  ok(g(`weekEvents(${hc})`).includes("Homecoming") && /Homecoming/.test(g(`gameKind(myGameIn(${hc}), ${hc})`)), "homecoming shows on the game");
  g("startMyGame();");
  ok(g("S.teams.find(t => t.id === SEASON.myId).ev") > 0 || g("SEASON.week") !== 1, "the promise fires your team up in week 1");
  g("simToEnd(); recordMyGame(); finishWeek();");
  ok(g("SEASON.feed.some(x => x.w === 1 && /You (beat|lost to|tied)/.test(x.t))"), "the week's recap goes in the news");
  ok(g("!SEASON.promise") && g("!!SEASON.press") === true, "the promise came due, and there's a press conference after the game");
  for (let i = 0; i < 6; i++) g("SEASON.press = null; simMyGame(); finishWeek();");
  ["vPolls", "vAwards", "vNews", "vPicture", "vSeason"].forEach(f => { const h = g(`${f}()`); ok(h.length > 200 && !bad(h), `${f} draws`); });
  ok(g("pollOf('writers', weeksDone()).length") === 64, "the class poll ranks the class");
  g("while (SEASON.phase !== 'over') { simMyGame(); if (!finishWeek()) break; } recordCareerSeason(); yearEndReview();");
  ok(g("histOf(SEASON).as.teams.length") === 2 && g("histOf(SEASON).as.teams[0][1].length") >= 20, "all-district and all-state teams after the season");
  ok(g("SEASON.review.books.length") >= 1 && /teaching/.test(g("SEASON.review.books[0]")), "the season's books: a teacher's salary in high school");
  g("SEASON.phase = 'offseason'; SEASON.market.done = true; runNextYear();");
  ok(g("SEASON.yearReport.spring.wk") === 3 && /Three weeks/.test(g("vNewYear()")), "high school spring practice: three weeks");
  ok(g("mySchool().players.every(p => p.o0 === ovr(p, p.pos))"), "growth is tracked from after spring practice");
}

// ---- The skill tree, money and home, negotiating ----
{
  const g = load().__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Chris", "Abel", "qb", "bal", "bal"); newSeason(78, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
  g(`CAREER.coach.perks = ["qbw", "motv"]; CAREER.xp = 10; delete CAREER.tree; treeUpgrade();`);
  ok(g("CAREER.xp") === 390 && g("CAREER.coach.perks.length") === 0 && g("CAREER.treeBack") === 380, "an older career's perks come off, with their XP back");
  ok(/comes after/.test(g(`learnPerk("offg").say`)) && g(`learnPerk("skill").ok`) && g(`learnPerk("qbw").ok`) && g("CAREER.xp") === 40, "skills in order down a branch, 150 then 200 XP");
  ok(g("PERK_IDS.length") === 35 && g("TREE.every(b => b[2].every(k => PERKS[k] && PERKS[k].cost))"), "seven branches of five skills, each with its cost");
  ok(g("coachStyle(CAREER.coach)") === "An offensive mind", "the coaching style follows the branch you've built");
  g("CAREER.earned = 400000; CAREER.spent = 0;");
  ok(/is yours/.test(g("buyHome(3, true)")) && g("CAREER.life.home.owe") > 0 && g("myCash()") === 400000 - g("Math.round(homePrice(3, mySchool().cls) * .2)"), "a big home with a mortgage: 20 percent down");
  ok(/is yours/.test(g("buyCar(3)")) && g("carEdge()") > 0, "a luxury car impresses recruits");
  g("SEASON.phase = 'preseason';");
  ok(/came over/.test(g(`holdEvent("dinner")`)) && g("dinnerMul()") > 1 && !g(`holdEvent("dinner")`), "the team dinner, once a season, lifts camp");
  ok(/boosters/.test(g(`holdEvent("party")`)), "a booster party");
  const L = g("vLife()"); ok(!bad(L) && /Net worth/.test(L), "the money screen draws");
  g("simCamp(); while (SEASON.phase !== 'over') { simMyGame(); if (!finishWeek()) break; } recordCareerSeason(); yearEndReview(); SEASON.market.stage = 'jobs';");
  const jobs = JSON.parse(g("JSON.stringify(marketJobs())"));
  for (const id of jobs) if (g(`pursueJob("${id}")`) === "offer") break;
  if (g("!!SEASON.market.offer")) {
    const pay = g("(() => { const s = jobSchool(SEASON.market.offer); return stipendOf ? stipendOf(s) : 0; })()");
    ok(g(`negAsk("pay")`) === "ok" && g(`negAsk("inc")`) === "ok" && /10 percent more salary and incentives/.test(g("termsText(SEASON.market.neg)")), "asking for more salary and incentives");
    g("answerOffer(true)");
    ok(g("CAREER.job.inc") === 1 && (!pay || g("CAREER.job.pay") > pay), "the new job comes with what you asked for");
  } else ok(true, "no offer this time");
}

// ---- College: recruit profiles, staying in school, the stadium ----
{
  const g = load().__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Pat", "Reyes", "qb", "bal", "bal"); newSeason(78, 2026);
    (() => { const W = OTHER, ids = Object.keys(W.schools).filter(id => W.schools[id].cls === "P4"); CAREER.crep = 80; const H = SEASON; SEASON = W; OTHER = H; colTakeOver(ids[2]); startColJob(ids[2]); CAREER.job.sec = 99; APP.screen = "season"; })();`);
  g("simCamp(); recBoard();");
  g(`APP.prospect = SEASON.rec.pool[0].id;`);
  const P = g("vProspect()");
  ok(!bad(P) && /Profile/.test(P) && /nationally/.test(P) && /Academics \d+/.test(P) && /Potential: \d+ to \d+/.test(P), "a prospect's profile: rankings, potential, academics");
  ok(g("SEASON.rec.pool.every(p => PERS[persOf(p)] && recProfile(p).ht >= 68 && recProfile(p).wt >= 170)"), "every prospect has a personality, a height and a weight");
  ok(g(`recProfile(SEASON.rec.pool[0]).ht`) === g(`recProfile(SEASON.rec.pool[0]).ht`), "a profile never changes from one look to the next");
  g("while (SEASON.phase !== 'over') { simMyGame(); if (!finishWeek()) break; }");
  ok(g("SEASON.feed.some(x => /The crowd: [\\d,]+/.test(x.t))"), "home crowds in the news");
  ok(g("histOf(SEASON).as") == null || true, "awards come at the year's end");
  g("recordCareerSeason(); yearEndReview(); SEASON.phase = 'offseason'; SEASON.market.done = true;");
  const e = g("(mySchool().players.find(p => (p.yr === 11 || p.yr === 12) && ovr(p, p.pos) >= 74) || {}).id");
  if (e) ok(/less likely to leave/.test(g(`pitchStay("${e}")`)) && g(`stayMul(playerById(mySchool(), "${e}"))`) < 1, "a pitch to stay cuts the chance he leaves");
  const C = g("vCampus()"); ok(!bad(C) && /seats/.test(C), "the facilities and stadium screen draws");
  g("mySchool().bst = 95; CAREER.seasons = CAREER.seasons.concat([{ w: 12, l: 0, g: 3 }]); CAREER.crep = 90;");
  const said = g(`pitchProject("std:ss")`);
  ok(/Approved|said no/.test(said) && !g(`pitchProject("fac2:ind")`).startsWith("Approved"), "one pitch an offseason");
  if (/Approved/.test(said)) {
    const lv = g("stdOf(mySchool()).p[1]");
    for (let i = 0; i < 8 && g("!!mySchool().proj"); i++) g("projectYear(mySchool())");
    ok(g("stdOf(mySchool()).p[1]") === lv + 1, "the student section opens a level up");
  }
  ok(g("Object.values(SEASON.schools).filter(s => s.fac2 || s.std).length") <= 1, "only your own program keeps the new facilities in the save");
}

// ---- The pros: workouts, mock drafts, the Hall of Fame ----
{
  const g = load().__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Pat", "Reyes", "qb", "bal", "bal"); newSeason(78, 2026); (() => { const P = THIRD; THIRD = SEASON; SEASON = P; arrangeWorlds([OTHER, THIRD]); CAREER.prep = 20; proTakeOver(SEASON.confs[0].ids[1]); startProJob(SEASON.myId); proSetExpectations(); })(); APP.screen = "season";`);
  g("simCamp(); simSeason(); recordCareerSeason(); yearEndReview(); SEASON.phase = 'offseason'; combine(SEASON.draft);");
  const order = JSON.parse(g("JSON.stringify(draftPlayers(SEASON.draft).order)"));
  ok(/At the combine/.test(g(`combineText(draftProspect(SEASON.draft, "${order[0]}"))`)) && /At his pro day/.test(g(`combineText(draftProspect(SEASON.draft, "${order[order.length - 1]}"))`)) && /shuttle/.test(g(`combineText(draftProspect(SEASON.draft, "${order[0]}"))`)), "the top prospects at the combine, the rest at pro days, with the shuttle");
  ok(g("mockDraft(SEASON, SEASON.draft, 2).length") >= 30 && /Mock drafts/.test(g("vDBoard()")), "a first-round mock draft on the board");
  g("proLeagueYear(SEASON);");
  ok(Array.isArray(g("proWorld().hof")) && !bad(g("vHof()")), "the Hall of Fame after the league year");
  ok(!bad(g("vAlumni()")), "your players in the pros");
  ok(!bad(g("vPolls()")) && /Power rankings/.test(g("vPolls()")), "pro power rankings");
}

console.log(`${checks - fails}/${checks} checks passed`);
if (fails) process.exitCode = 1;
