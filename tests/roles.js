// The job market's Role filter and the coordinator jobs that would be a step down (player reports of Dec
// 2026): head coaches at all three levels, fired and not, and taking a step down across every level.
// Usage: node tests/roles.js
const { load } = require("./load.js");
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const text = html => html.replace(/<[^>]*>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");
const CASES = {
  pro: ["SEASON", `"p9"`, "CAREER.prep = 5; CAREER.crep = 62; CAREER.rep = 60;"],
  P4: ["OTHER", `Object.keys(W.schools).find(i => W.schools[i].cls === "P4" && W.schools[i].trad > 55)`, "CAREER.crep = 70;"],
  D3: ["OTHER", `Object.keys(W.schools).find(i => W.schools[i].cls === "D3")`, "CAREER.crep = 25;"],
  "6A": ["SEASON", `Object.keys(W.schools).find(i => W.schools[i].cls === "6A")`, "CAREER.rep = 45;"],
  "1A": ["SEASON", `Object.keys(W.schools).find(i => W.schools[i].cls === "1A")`, "CAREER.rep = 22;"],
};
// (each career is played to its first job market once, then loaded again from a save)
const MADE = {};
function market(k, seed) {
  if (MADE[k]) { MADE[k].g(`applySave(upgradeSave(JSON.parse(${JSON.stringify(MADE[k].save)})))`); return MADE[k].g; }
  const g = load().__get, [W, id, rep] = CASES[k];
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Al", "Fox", "qb", "bal", "bal"); newSeason(${seed}, 2026);`);
  g(`startAt((W => ${id})(${W})); simSeason(); APP.screen = "season"; act("summary"); act("offseason"); ${rep}
    Object.assign(SEASON.review, { fired: false, letGo: false, promo: false, follow: null }); Object.assign(SEASON.market, { offer: null, fallback: null }); APP.screen = "market";`);
  MADE[k] = { g, save: g("JSON.stringify(currentSave())") };
  return g;
}
const pressed = (html, a, v) => new RegExp(`data-a="${a}" data-v="${v}" aria-pressed="true"`).test(html);
for (const k of Object.keys(CASES)) {
  const g = market(k, 990);
  let html = g("vMarket()");
  ok(["all", "hc", "co"].every(v => html.includes(`data-a="jobrole" data-v="${v}"`)) && pressed(html, "jobrole", "all"), `${k}: the Role choices are there`);
  const up = g("coordJobs().length"), down = g("coordStepDowns().length"), n = g("marketJobs().length");
  ok(g("sortedJobs().length") === n && !/· a step down/.test(html), `${k}: All lists no step down`);
  ok(g("coordJobs().every(j => !isStepDown(j)) && coordStepDowns().every(isStepDown)"), `${k}: up and down never mix`);
  if (k === "pro" || k === "6A") ok(up === 0 && down > 0 && /No coordinator job would be a step up for you\./.test(text(html)) && text(html).includes(`${down} coordinator job`), `${k}: the market says the ${down} coordinator jobs are steps down`);
  g(`act("jobrole", { v: "co" })`); html = g("vMarket()");
  ok(g("sortedJobs().length") === up + down && (html.match(/· a step down/g) || []).length === down && g("sortedJobs().every(j => jobRole(j) && !!interestInJob(j))"), `${k}: Coordinator lists every one, ${up} up and ${down} marked as a step down`);
  g(`act("jobrole", { v: "hc" })`); html = g("vMarket()");
  ok(g("sortedJobs().every(j => !jobRole(j))") && !/step down/.test(html), `${k}: Head coach lists only those`);
  // None open: the list says why, and the choices stay
  g(`SEASON.market.__t = SEASON.market.tried; SEASON.market.tried = Object.fromEntries(coordOpen().map(j => [j, "no"])); act("jobrole", { v: "co" })`); html = g("vMarket()");
  ok(/No coordinator job is open to you right now\. You've already asked/.test(text(html)) && pressed(html, "jobrole", "co") && (!g("marketJobs().length") || /data-a="joball"/.test(html)), `${k}: with none left it says so`);
  g(`SEASON.market.tried = {}; delete SEASON.market.__t; window_bar = coordBar; coordBar = () => null;`); html = g("vMarket()");
  ok(/want a bigger reputation than yours/.test(text(html)), `${k}: or that your reputation is short`);
  g(`coordBar = window_bar; act("jobrole", { v: "all" })`);
  // Fired: every job that would have you is in the list, and none is a step down
  g("SEASON.review.fired = true");
  ok(g("coordJobs().length") === up + down && g("coordStepDowns().length") === 0 && /data-a="jobrole"/.test(g("vMarket()")), `${k}: fired, they're all listed`);
  // The computer's choices never take a step down
  g("SEASON.review.fired = false; autoMarket()");
  ok(!g("coordRole()") || up > 0, `${k}: nothing takes a step down for you`);
}
// Taking one, to every level it can lead to, through the next season
for (const k of ["pro", "P4", "6A"]) {
  const levels = (g => g("[...new Set(coordStepDowns().map(j => levelOf(jobSchool(j).cls)))]"))(market(k, 990));
  ok(levels.length > 0, `${k}: steps down to ${levels.join(", ")}`);
  for (const lv of levels) {
    const g = market(k, 990), jid = g(`coordStepDowns().find(j => levelOf(jobSchool(j).cls) === "${lv}")`), [sid, role] = jid.split("~"), J = JSON.stringify(jid), old = g("SEASON.myId");
    const t = `${k} head coach to ${lv} ${role}`;
    g(`act("jobrole", { v: "co" }); act("joblook", { v: ${J} })`);
    ok(g("APP.screen") === "joblook" && /data-a="pursue"/.test(g("vJobLook()")), `${t}: a closer look, with Pursue`);
    g(`act("back"); act("pursue", { v: ${J} })`);
    ok(g("SEASON.market.offer") === jid || g(`SEASON.market.tried[${J}]`) === "no", `${t}: the school answers`);
    g(`delete SEASON.market.tried[${J}]; SEASON.market.offer = ${J}; act("accept"); if (SEASON.market.counter) act("accept"); currentView()();`);
    ok(g("SEASON.market.done"), `${t}: taken`);
    for (let i = 0; i < 12 && g("SEASON.phase") === "offseason"; i++) g("nextSeason(); afterYearTurn();");
    ok(g("SEASON.myId") === sid && g("coordRole()") === role && g("hereLevel()") === lv && !g("isYou(mySchool().coach)"), `${t}: the new season starts there, under its head coach`);
    g(`relinkCareer(); APP.screen = "season"; currentView()(); simSeason();`);
    ok(g("SEASON.phase") === "over", `${t}: and the season plays out`);
    g(`act("summary"); currentView()(); act("offseason"); currentView()();`);
    ok(g("SEASON.phase") === "offseason" && g("CAREER.seasons[CAREER.seasons.length - 1].role") === role, `${t}: in your record as a coordinator's season`);
  }
}
// Stepping down as a head coach: to every level below, through the next season
for (const [k, lvs] of [["pro", ["col", "hs"]], ["P4", ["col", "hs"]], ["6A", ["hs"]]]) {
  for (const lv of lvs) {
    const g = market(k, 990), t = `${k} head coach to ${lv} head coach`;
    const id = g(`hcJobs().find(i => levelOf(jobSchool(i).cls) === "${lv}" && hcBarOf(jobSchool(i)) < hcBarOf(mySchool()))`), J = JSON.stringify(id);
    ok(!!id, `${t}: listed`);
    if (!id) continue;
    ok(g("vMarket()").includes(`data-a="pursue" data-v="${id}"`) && g(`(act("joblook", { v: ${J} }), APP.screen === "joblook" && /data-a="pursue"/.test(vJobLook()))`), `${t}: on All, with a closer look`);
    const cash = g("myCash()");
    g(`act("back"); SEASON.market.offer = ${J}; vMarket(); act("accept"); if (SEASON.market.counter) act("accept"); currentView()();`);
    ok(g("SEASON.market.done") && g("myCash()") >= 0, `${t}: taken (savings ${cash} to ${g("myCash()")})`);
    for (let i = 0; i < 12 && g("SEASON.phase") === "offseason"; i++) g("nextSeason(); afterYearTurn();");
    ok(g("SEASON.myId") === id && g("hereLevel()") === lv && g("iRun()") && g("isYou(mySchool().coach)"), `${t}: the new season starts there, in charge`);
    g(`relinkCareer(); APP.screen = "season"; currentView()(); simSeason();`);
    g(`act("summary"); currentView()(); act("offseason"); currentView()(); APP.screen = "market"; currentView()();`);
    const last = g("CAREER.seasons[CAREER.seasons.length - 1]");
    ok(g("SEASON.phase") === "offseason" && last.w + last.l > 0 && !last.role && Number.isFinite(g("myRep()")), `${t}: a full season, on your record as head coach`);
  }
}
// Coming down to a high school in any class, as either kind of coach: a full schedule against its own class
const PAPER = `[OTHER, THIRD].find(w => w && w.schools && !w.lvl)`;
for (const k of ["pro", "P4"]) {
  for (const cls of ["1A", "2A", "4A", "6A"]) {
    for (const role of ["", "oc"]) {
      const g = market(k, 990), t = `${k} to a ${cls} ${role || "head coach"}`;
      // (any school of the class: which ones have openings is up to the season)
      const id = g(`Object.keys(${PAPER}.schools).find(i => ${PAPER}.schools[i].cls === "${cls}")`), jid = role ? `${id}~${role}` : id;
      g(`SEASON.market.offer = ${JSON.stringify(jid)}; act("accept"); if (SEASON.market.counter) act("accept");`);
      for (let i = 0; i < 12 && g("SEASON.phase") === "offseason"; i++) g("nextSeason(); afterYearTurn();");
      const games = "Array.from({ length: REGULAR_WEEKS }, (_, i) => myGameIn(i + 1))";
      ok(g("SEASON.myId") === id && g(`${games}.every(gm => gm && SEASON.schools[gm.h].cls === "${cls}" && SEASON.schools[gm.a].cls === "${cls}")`), `${t}: ten games, all in ${cls}`);
      if (cls !== "2A") continue;
      g(`simSeason(); act("summary"); act("offseason");`);
      ok(g("(x => x.w + x.l + (x.t || 0))(CAREER.seasons[CAREER.seasons.length - 1])") >= 10, `${t}: and they're played`);
    }
  }
}
// A save from before the fix, at the start of a season with no games
{
  const g = market("P4", 990), id = g(`Object.keys(${PAPER}.schools).find(i => ${PAPER}.schools[i].cls === "3A")`);
  g(`SEASON.market.offer = ${JSON.stringify(id)}; act("accept"); if (SEASON.market.counter) act("accept"); nextSeason(); afterYearTurn(); SEASON.weeks = paperSchedule("1A");`);
  ok(!g("myGameIn(1)"), "an old save with the wrong class's games");
  g("applySave(upgradeSave(JSON.parse(JSON.stringify(currentSave()))))");
  ok(g("!!myGameIn(1) && !!myGameIn(10)"), "gets its own when it loads");
  const before = g("JSON.stringify(SEASON.weeks)"); g("relinkCareer()");
  ok(g("JSON.stringify(SEASON.weeks)") === before, "once, and a right schedule is left alone");
}
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
