// Milestone 11: God mode. Off by default and per career; setting player ratings, potential and traits
// (on teams kept in full, on paper, and pro records), a team's prestige, any coach's ratings, your
// coach's perks; simming your game to a win or a loss; forcing other games; forcing pro trades.
// Usage: node tests/god.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const fresh = () => { const sb = load(); return { sb, g: sb.__get, F: sb.__fts }; };
const startHS = (g, seed) => g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Pat", "Ruiz", "qb", "bal", "bal"); newSeason(${seed}, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
const startAt = (g, seed, id) => g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Al", "Fox", "qb", "bal", "bal"); newSeason(${seed}, 2026); startAt("${id}")`);
const toWeek1 = g => g(`(() => { if (SEASON.phase === "preseason") { SEASON.phase = "regular"; SEASON.camp = 0; } })()`);
// Opens a team's roster from the tools, then one of its players
const openPlayer = (g, F, team, pid) => { g(`APP.screen = "god"`); F.act("godteam", { v: team }); if (pid) F.act("player", { v: pid }); };
const shown = (g, team, pid, k) => g(`(() => { const p = playerById(seasonSchool("${team}"), "${pid}"); return ["pot", "eth", "sta", "hlt"].includes("${k}") ? p["${k}"] : p.r["${k}"]; })()`);

// ---- Off by default, and the switch ----
{
  const { g, F } = fresh();
  startHS(g, 4242);
  ok(!g("godOn()") && g("CAREER.god") === undefined, "a new career starts with God mode off");
  const home = g("vHome()");
  ok(/data-a="godmode" aria-pressed="false"/.test(home) && !/data-a="god"[ >]/.test(home), "the main menu has the switch, off, and no tools");
  g(`APP.screen = "season"`);
  ok(!/God mode/.test(g("currentView()()")), "the week ahead has no God mode panel");
  const other = g(`classDistricts("1A").find(d => d.n !== SEASON.district).ids[0]`), pid = g(`seasonSchool("${other}").players[0].id`);
  g(`seasonRoster("${other}")`);
  ok(!/data-god=/.test(g("vRoster()")), "a roster has no God mode boxes");
  F.act("player", { v: pid });
  ok(!/data-god=/.test(g("vPlayer()")) && /<h3>Ratings<\/h3>/.test(g("vPlayer()")), "a player's ratings are a plain list");
  ok(!/data-god=/.test(g("vCoach()")) && !/data-a="godperk"/.test(g("vCoach()")), "your coach's screen has no God mode panel");
  const spd = shown(g, other, pid, "spd");
  g(`godTyped("p|spd", "${spd === 99 ? 98 : 99}")`);
  ok(shown(g, other, pid, "spd") === spd && !g("SEASON.godP"), "a God mode box does nothing while it's off");
  ok(g(`(() => { const gm = { h: "x", a: "y", hs: 10, as: 20, force: "h" }; godForce(gm); return gm.hs === 10 && gm.as === 20; })()`), "and a forced result is left alone");
  F.act("godmode");
  ok(g("godOn()") && g("CAREER.god") === true && /data-a="godmode" aria-pressed="true"/.test(g("vHome()")) && /data-a="god">God mode tools/.test(g("vHome()")), "the switch turns it on, and the main menu offers the tools");
  ok(g(`(() => { const gm = { h: "x", a: "y", hs: 10, as: 20, force: "h" }; godForce(gm); const one = gm.hs === 20 && gm.as === 10; const t = { h: "x", a: "y", hs: 14, as: 14, force: "a" }; godForce(t); return one && t.as === 17 && t.hs === 14; })()`), "on, a forced result is turned around if it went the other way, and a tie gets the winner a field goal");
  F.act("god");
  ok(g("APP.screen") === "god" && /God mode tools/.test(g("vGod()")), "the tools screen");
  F.act("godmode");
  ok(!g("godOn()") && g("APP.screen") === "home" && g("CAREER.god") === undefined, "turning it off from the tools goes back to the main menu");
  F.act("godmode");
  const save = g("JSON.stringify(currentSave())"), s2 = fresh();
  s2.g(`(() => { const d = upgradeSave(JSON.parse(${JSON.stringify(save)})); applySave(d); })()`);
  ok(s2.g("godOn()"), "a save keeps it on");
}

// ---- Players: on paper, kept in full, and next season ----
{
  const { g, F } = fresh();
  startHS(g, 777);
  F.act("godmode");
  toWeek1(g);
  const other = g(`classDistricts("1A").find(d => d.n !== SEASON.district).ids[2]`);
  ok(!g(`isFull(SEASON.schools["${other}"])`), "a school in another district is on paper");
  const kids = g(`JSON.stringify(seasonSchool("${other}").players.filter(p => p.yr <= 10).slice(0, 4).map(p => p.id))`);
  const ids = JSON.parse(kids), pid = ids[0];
  openPlayer(g, F, other, pid);
  ok(g("APP.screen") === "player" && g("APP.view.back") === "god" && /data-god="p\|spd"/.test(g("vPlayer()")) && /data-god="p\|pot"/.test(g("vPlayer()")), "a player on paper: a box for every rating, his potential and the rest");
  g(`godTyped("p|spd", "97")`);
  ok(shown(g, other, pid, "spd") === 97, "a rating set shows as set");
  g("REBUILT.clear()");
  ok(shown(g, other, pid, "spd") === 97, "and stays when the school is rebuilt from its seed");
  g(`godTyped("p|pot", "88")`); g(`godTyped("p|eth", "95")`);
  g("REBUILT.clear()");
  ok(shown(g, other, pid, "pot") === 88 && g(`playerById(seasonSchool("${other}"), "${pid}").potSeen`) === 3 && shown(g, other, pid, "eth") === 95, "potential (the staff sees it right) and work ethic");
  g(`godTyped("p|awr", "99")`);
  g(`SEASON.week = 7; REBUILT.clear();`);
  const held = shown(g, other, pid, "awr");
  g(`godTyped("p|awr", "50")`); g("REBUILT.clear()");
  ok(held === 99 && shown(g, other, pid, "awr") === 50, "a number held at 99 through weeks of practice still comes down to the number set");
  g("SEASON.week = 1; REBUILT.clear()");
  ok(g(`godTyped("p|spd", "120")`) === undefined && shown(g, other, pid, "spd") === 97 && g(`godSetPlayer("spd", "abc")`) === null, "a number past 99, or no number, changes nothing");
  // A backup raised past the starter starts, and the team's quick-sim ratings move
  const qb2 = g(`seasonSchool("${other}").depth.QB[1]`), off0 = g(`SEASON.schools["${other}"].rating.off`);
  F.act("back"); F.act("player", { v: qb2 });
  ["acc", "arm", "awr", "elu", "spd", "bsc"].forEach(k => g(`godTyped("p|${k}", "99")`));
  g("REBUILT.clear()");
  ok(g(`seasonSchool("${other}").depth.QB[0]`) === qb2 && g(`SEASON.schools["${other}"].rating.off`) > off0, "a backup quarterback set to 99s starts, and the team's offense rates higher");
  // Your own team, kept in full: changed where it is, and your depth chart is yours
  const mine = g("SEASON.myId"), myQb2 = g("mySchool().depth.QB[1]"), r0 = g("mySchool().rating.off");
  openPlayer(g, F, mine, myQb2);
  ["acc", "arm", "awr"].forEach(k => g(`godTyped("p|${k}", "99")`));
  ok(g(`playerById(mySchool(), "${myQb2}").r.acc`) === 99 && g("mySchool().depth.QB[1]") === myQb2 && g("mySchool().rating.off") >= r0, "your own player changes in place, and your depth chart stays as you set it");
  // A save, then next season
  const save = g("JSON.stringify(currentSave())"), s2 = fresh();
  s2.g(`(() => { const d = upgradeSave(JSON.parse(${JSON.stringify(save)})); applySave(d); })()`);
  ok(s2.g(`playerById(seasonSchool("${other}"), "${pid}").r.spd`) === 97 && s2.g(`playerById(seasonSchool("${other}"), "${qb2}").r.acc`) === 99, "a save keeps the changes on paper");
  g(`simSeason(); act("offseason"); autoMarket(); runNextYear()`);
  ok(g("SEASON.year") === 2027 && !!g(`SEASON.godP && SEASON.godP["${pid}"]`), "the changes go on into the next season");
  const still = ids.find(id => g(`!!playerById(seasonSchool("${other}"), "${id}")`) && id === pid);
  if (still) {
    const raw = g(`playerById(rebuildSchool(SEASON.schools["${other}"], practiceWeeks(), true), "${pid}").r.spd`), d = g(`SEASON.godP["${pid}"].spd`);
    ok(shown(g, other, pid, "spd") === Math.min(99, Math.max(1, raw + d)), "a year on, he's as far above what the seed makes him as he was set");
  } else ok(true, "(the player left the school)");
}

// ---- Teams: prestige and coaches; your coach's ratings and perks ----
{
  const { g, F } = fresh();
  startHS(g, 31);
  F.act("godmode");
  const other = g(`classDistricts("2A")[3].ids[1]`), s = `SEASON.schools["${other}"]`;
  openPlayer(g, F, other);
  ok(g("APP.screen") === "roster" && /data-god="t\|trad"/.test(g("vRoster()")) && /data-god="t\|c\|off"/.test(g("vRoster()")), "a team's roster: its prestige and its coach's ratings");
  const t0 = g(`${s}.trad`), off0 = g(`${s}.rating.off`);
  g(`godTyped("t|trad", "95")`);
  ok(g(`${s}.trad`) === 95 && Math.abs(g(`${s}.rating.off`) - off0 - (g("prestigeShift(95)") - g(`prestigeShift(${t0})`))) < .01, "prestige set, and the team's ratings move with it");
  ok(!g(`NAMES.s["${other}"]`) && g(`${s}.pEd`) === undefined, "it's this career's: no name list is pinned");
  g(`godTyped("t|c|off", "99")`); g(`godTyped("t|c|def", "97")`); g(`godTyped("t|c|dev", "90")`);
  ok(g(`${s}.coach.off`) === 99 && g(`${s}.coach.dev`) === 90 && g(`${s}.rating.c`) === 98, "its coach's ratings, and what they add to a quick sim");
  g(`seasonRoster(SEASON.myId)`);
  ok(/on your coach's screen/.test(g("vRoster()")) && !/data-god="t\|c\|/.test(g("vRoster()")) && !g(`godSetTeam("coach", "off", "99")`), "on your own team, the coach is you: his ratings are on your coach's screen");
  const xp = g("CAREER.xp || 0");
  g(`APP.screen = "coach"`);
  ok(/data-god="c\|rct"/.test(g("vCoach()")) && (g("vCoach()").match(/data-a="godperk"/g) || []).length === g("PERK_IDS.length"), "your coach's screen: every rating and every perk");
  g(`godTyped("c|mot", "97")`); g(`godTyped("c|off", "12")`);
  ok(g("CAREER.coach.mot") === 97 && g("mySchool().coach.mot") === 97 && g("CAREER.coach.off") === 12 && g("mySchool().rating.c") === Math.round((12 + g("CAREER.coach.def")) / 2), "his ratings set outright, down as well as up");
  F.act("godperk", { v: "film" });
  ok(g(`coachHas(CAREER.coach, "film")`) && (g("CAREER.xp || 0")) === xp, "a perk for nothing");
  F.act("godperk", { v: "film" });
  ok(!g(`coachHas(CAREER.coach, "film")`), "and taken away");
}

// ---- Results: your game, and the others ----
{
  const { g, F } = fresh();
  startHS(g, 2024);
  F.act("godmode");
  toWeek1(g);
  g(`APP.screen = "season"`);
  const wk = g(`currentView()()`);
  ok(/data-a="godsim" data-v="win"/.test(wk) && /data-a="godres"/.test(wk), "the week ahead: sim a win or a loss, and this week's other games");
  let right = 0, forcedOk = 0, forcedN = 0;
  for (let w = 1; w <= 6; w++) {
    const others = JSON.parse(g(`JSON.stringify(godWeekGames().map(([i, gm]) => [i, gm.h, gm.a]))`));
    const pick = others.slice(0, 6).map(([i, h, a], k) => [i, k % 2 ? "h" : "a", k % 2 ? h : a]);
    pick.forEach(([i, v]) => F.act("godf", { t: String(i), v }));
    const want = w % 2 ? "win" : "loss";
    F.act("godsim", { v: want });
    const gm = JSON.parse(g(`JSON.stringify(myGameIn(${w}))`)), mine = gm.h === g("SEASON.myId") ? gm.hs - gm.as : gm.as - gm.hs;
    if (want === "win" ? mine > 0 : mine < 0) right++;
    pick.forEach(([i, , who]) => { forcedN++; if (g(`winnerOf(weekGames(${w})[${i}])`) === who) forcedOk++; });
  }
  ok(right === 6 && g("SEASON.week") === 7 && g("APP.screen") === "week", "Sim a win and Sim a loss: six weeks, each the way it was asked for");
  ok(forcedN === 36 && forcedOk === forcedN, "every forced game ends the way it was set");
  ok(g("SEASON.stats") && Object.keys(g("SEASON.stats")).length > 0, "your games count, with their stats");
  // Setting a game and letting it play again
  const [i0] = JSON.parse(g(`JSON.stringify(godWeekGames()[0])`));
  F.act("godf", { t: String(i0), v: "h" }); F.act("godf", { t: String(i0), v: "" });
  ok(!g(`weekGames(SEASON.week)[${i0}].force`), "a game set can be let play again");
  // The results screen, by district
  F.act("godres");
  const res = g("vGodRes()");
  ok(g("APP.screen") === "godres" && /aria-labelledby="gg\d+"/.test(res) && /Let it play/.test(res) && (res.match(/data-a="godrgrp"/g) || []).length >= 2, "this week's other games, by district, each with its three choices");
}

// ---- College: a program on paper, for the season ----
{
  const { g, F } = fresh();
  startAt(g, 55, "c40");
  F.act("godmode");
  const opp = g(`SEASON.confs.find(c => c.cls === "P4" && !c.ids.includes(SEASON.myId)).ids[0]`), s = `SEASON.schools["${opp}"]`;
  const qb = g(`seasonSchool("${opp}").depth.QB[0]`), off0 = g(`${s}.rating.off`);
  openPlayer(g, F, opp, qb);
  ["acc", "arm", "awr"].forEach(k => g(`godTyped("p|${k}", "99")`));
  g("REBUILT.clear()");
  ok(shown(g, opp, qb, "acc") === 99 && g(`${s}.rating.off`) > off0 && g(`${s}.godB.y`) === 2026 && g(`${s}.godB.o`) > 0, "a college program's quarterback: his ratings, and the program's rating this season");
  ok(g(`colRating(${s}, 2027).off`) === g(`colRating(Object.assign({}, ${s}, { godB: null }), 2027).off`), "next season's rating comes from its classes again");
  toWeek1(g);
  const n = g("godResGroups().length"), first = g("godResGroups()[0].k");
  ok(n > 20 && first === g("mySchool().conf"), "college games by conference, yours first");
  F.act("godrgrptop", { v: "D3" });
  ok(g(`godResGroups().find(x => x.k === APP.godResGrp).top`) === "D3", "picking a level shows its conferences");
  const [i, h] = JSON.parse(g(`JSON.stringify(godWeekGames().map(([i, gm]) => [i, gm.h])[3])`));
  F.act("godf", { t: String(i), v: "h" });
  F.act("godsim", { v: "win" });
  ok(g(`winnerOf(weekGames(1)[${i}])`) === h && g(`winnerOf(myGameIn(1))`) === "c40", "a forced college game and a simmed win");
}

// ---- The pros: forced trades ----
{
  const { g, F } = fresh();
  startAt(g, 55, "p9");
  ok(!g("CAREER.job.ctl") && /Your GM makes the trades/.test(g("vTrade()")), "with a general manager, trades are his");
  F.act("godmode");
  g(`APP.screen = "season"`);
  ok(/data-a="godtrade"/.test(g("currentView()()")), "God mode: Force a trade");
  F.act("godtrade");
  ok(g("APP.screen") === "trade" && /Trade for another team/.test(g("vTrade()")) && /data-a="trteam"/.test(g("vTrade()")), "the trade screen, for your team or another");
  F.act("trteam", { v: "p3" });
  const mine = g(`mySchool().players.find(p => p.pos === "QB").id`), qb = g(`proRoster(SEASON.schools.p3).players.find(p => p.pos === "QB").id`), wr = g(`proRoster(SEASON.schools.p3).players.find(p => p.pos === "WR").id`);
  F.act("trin", { t: "give", v: "p:" + mine }); F.act("trin", { t: "get", v: "p:" + qb }); F.act("trin", { t: "get", v: "p:" + wr });
  const v = g("vTrade()");
  ok(!g("tradeAnswer(SEASON, APP.trade).ok") && /data-a="godforce"/.test(v) && !/data-a="trsend"/.test(v), "a trade they'd turn down, and no GM's say: only Force this trade");
  F.act("godforce");
  ok(g(`mySchool().players.some(p => p.id === "${qb}") && mySchool().players.some(p => p.id === "${wr}")`) && g(`proRoster(SEASON.schools.p3).players.some(p => p.id === "${mine}")`) && !g("APP.trade"), "it goes through");
  ok(g(`(SEASON.off ? SEASON.off.news : Object.values(SEASON.news).flat()).some(t => /^You forced a trade/.test(t))`), "and makes the news");
  // Between two other teams, after the deadline, with a full roster making room
  g(`SEASON.phase = "regular"; SEASON.camp = 0; SEASON.week = 12;`);
  ok(!g("tradesOpen(SEASON)") && /you can still force one/.test(g("vTrade()")), "past the deadline, a trade can still be forced");
  F.act("godtrfrom", { v: "p5" });
  ok(g("APP.trFrom") === "p5" && !/data-a="trteam" data-v="p5"/.test(g("vTrade()")), "trading for another team");
  F.act("trteam", { v: "p6" });
  const a = g(`proRoster(SEASON.schools.p5).players.find(p => p.pos === "K").id`), b = JSON.parse(g(`JSON.stringify(proRoster(SEASON.schools.p6).players.filter(p => p.pos === "OL").sort((x, y) => ovr(y, "OL") - ovr(x, "OL")).slice(0, 3).map(p => p.id))`));
  const n5 = g("proRoster(SEASON.schools.p5).players.filter(p => !p.ir).length");
  F.act("trin", { t: "give", v: "p:" + a }); b.forEach(id => F.act("trin", { t: "get", v: "p:" + id }));
  ok(/The \w[\w ]* give/.test(g("vTrade()")) && g("APP.trade.from") === "p5", "the trade screen speaks for that team");
  const said = g("godTrade()");
  ok(b.every(id => g(`proRoster(SEASON.schools.p5).players.some(p => p.id === "${id}")`)) && g(`proRoster(SEASON.schools.p6).players.some(p => p.id === "${a}")`), "two other teams' trade goes through");
  ok(n5 + 2 <= 53 || (/To make room, let go/.test(said) && g("proRoster(SEASON.schools.p5).players.filter(p => !p.ir).length") <= 53), "a roster over 53 lets its lowest-rated players go, and says who");
  // A pro player on paper, weeks into the season
  g(`SEASON.week = 8`);
  const pp = g(`proRoster(SEASON.schools.p7).players.find(p => p.age <= 24).id`);
  openPlayer(g, F, "p7", pp);
  g(`godTyped("p|spd", "71")`); g("REBUILT.clear()");
  ok(shown(g, "p7", pp, "spd") === 71, "a pro player on paper shows the number set, practice and all");
  F.act("back");
  g(`godTyped("t|c|off", "20")`);
  ok(g("SEASON.schools.p7.coach.off") === 20 && g("SEASON.schools.p7.rating.c") === Math.round((20 + g("SEASON.schools.p7.coach.def")) / 2), "a pro coach's ratings");
}

// ---- Retiring: the next coach keeps the switch ----
{
  const { g, F } = fresh();
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots(); CAREER = null; newCareer("Sam", "Hale", "qb", "bal", "bal"); newSeason(91, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
  F.act("godmode");
  g(`setRetire(true); simSeason(); act("offseason"); autoMarket(); runNextYear()`);
  ok(g("APP.screen") === "retired" && g("godOn()"), "a retired coach's career keeps God mode on");
  F.act("lgnext"); F.typed("first", "Jo"); F.typed("last", "Hale"); F.act("makecoach");
  ok(g("APP.screen") === "pick" && g("godOn()"), "and so does the next coach");
}

console.log(`${checks - fails}/${checks} checks passed`);
if (fails) process.exit(1);
