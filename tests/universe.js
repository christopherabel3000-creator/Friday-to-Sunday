// Milestone 10: the fill-in template and its loader, prestige, colors, rivalries, conference swaps, your
// non-conference schedule, the history (records, coaches, awards, record books, series), starting
// anywhere, and the 2026 College Football Playoff rules.
// Usage: node tests/universe.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const fresh = () => { const sb = load(); return { sb, g: sb.__get, F: sb.__fts }; };
const startHS = (g, seed) => g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Pat", "Ruiz", "qb", "bal", "bal"); newSeason(${seed}, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
// Plays your season out (your games simmed) to the end
const playOut = g => g(`(() => { if (SEASON.phase === "preseason") { SEASON.phase = "regular"; SEASON.camp = 0; } for (let guard = 0; guard < 40 && SEASON.phase !== "over"; guard++) { const gm = myGameIn(SEASON.week); if (gm && !played(gm)) simMyGame(); finishWeek(); } })()`);
// The review, a closed market, and the next season
const turnYear = g => { g(`act("offseason")`); g(`(() => { const M = SEASON.market; if (M && !M.done) { M.done = true; M.stage = "done"; } })()`); g(`act("nextyear")`); };

// ---- The fill-in template and the loader ----
{
  const { g, F } = fresh();
  startHS(g, 4242);
  const t = g(`namesTemplate("all")`), lines = t.split("\n");
  ok(lines.length > 1700 && /^# Friday to Sunday names template/.test(lines[0]), `the whole template: every slot in the world (${lines.length} lines)`);
  ok(/school c0: .+ \/ .+ \/ [A-Z0-9&]+ \/ prestige \d+ \/ color \w/.test(t) && /school d1s1: /.test(t) && /school 6Ad8s8: /.test(t) && /school p31: /.test(t), "every school: name, mascot, abbreviation, prestige and color, high school, college and pro");
  ok(/# Power conference 1: .+ \(k0\), 17 programs/.test(t) && /# Class 3A, District 2/.test(t) && /division pd7: /.test(t) && /league bowl: Sunday Bowl/.test(t) && /bowl Lone Pine Bowl: /.test(t), "notes say what each block is, and the conferences, divisions, bowls and the league are in it");
  ok((t.match(/^rivalry /gm) || []).length === 543 && /rivalry \w+ \w+: the \w+ [\w ]+ {2}# /.test(t), "every rivalry, with the two schools' names in a note");
  ok(g(`namesTemplate("hs")`).split("\n").filter(l => l.startsWith("school")).length === 384 && g(`namesTemplate("col")`).split("\n").filter(l => l.startsWith("school")).length === 670 && g(`namesTemplate("pro")`).split("\n").filter(l => l.startsWith("school")).length === 32, "by part: 384 high schools, 670 colleges, 32 pro teams");
  const r0 = g(`namesLoad(${JSON.stringify(t)})`);
  ok(r0.n > 1700 && r0.bad.length === 0 && g("namesCount()") === 0, "loading the template back unchanged reads every line and changes nothing");
  const trad0 = g("OTHER.schools.c0.trad"), lvl0 = g("OTHER.schools.c0.level"), off0 = g("OTHER.schools.c0.rating.off"), abbr1 = g("OTHER.schools.c1.abbr");
  const list = ["```", "# my edits", "- **school c0: Alabama / Crimson Tide / BAMA / prestige 95 / color Crimson and White**", "school c999: Nope / Nope",
    "school c1: Auburn / Tigers / " + abbr1 + " / prestige 120", "school c2: Georgia / Bulldogs / color Plaid", "1. rivalry c0 c1: The Iron Bowl  # Alabama and Auburn",
    "rivalry d1s1 d8s1: Far Away", "swap c3 c140", "this is junk", "```"].join("\n");
  const r1 = g(`namesLoad(${JSON.stringify(list)})`), why = r1.bad.map(b => `${b.line}: ${b.why}`).join(" | ");
  ok(r1.n === 5, `lines with list markers, bold, code fences and notes after # are read (${r1.n})`);
  ok(r1.bad.length === 5 && /^4: there's no school c999/.test(why) && /5: prestige must be/.test(why) && /6: Plaid isn't one of the game's colors/.test(why) && /8: high school rivals must be in one class/.test(why) && /10: it isn't in a form/.test(why), `the lines it couldn't read, each with why (${why})`);
  ok(g("schoolName(OTHER.schools.c0)") === "Alabama Crimson Tide" && g("OTHER.schools.c0.abbr") === "BAMA" && g("OTHER.schools.c0.colorName") === "Crimson", "a school's name, mascot, abbreviation and color (the first color the game has)");
  ok(g("OTHER.schools.c1.abbr") !== abbr1 && g("OTHER.schools.c1.abbr") === g(`schoolAbbr("Auburn")`), "a new name with the old abbreviation gets one made from the new name");
  g(`namesLoad("school c0: Alabama / Crimson Tide")`);
  ok(g("OTHER.schools.c0.abbr") === "BAMA" && g("OTHER.schools.c0.trad") === 95, "the same name again, with nothing after it, leaves the abbreviation and the rest alone");
  g(`namesLoad("school c0: Tulane / Green Wave")`);
  ok(g("OTHER.schools.c0.abbr") === g(`schoolAbbr("Tulane")`) && g("OTHER.schools.c0.colorName") === "Crimson", "a different name with no abbreviation gets one made from it");
  g(`namesLoad("school c0: Alabama / Crimson Tide / BAMA")`);
  ok(g("OTHER.schools.c0.trad") === 95 && trad0 !== 95, "prestige: the program's tradition takes it");
  const dLv = g("prestigeShift(95)") - g(`prestigeShift(${trad0})`);
  ok(g("OTHER.schools.c0.level") === lvl0 + dLv && Math.abs(g("OTHER.schools.c0.rating.off") - off0 - dLv) < .11, `and a program on paper's talent moves with it (${dLv} levels)`);
  ok(g(`rvNow("c0", "c1").nm`) === "The Iron Bowl" && g(`rvRivalsOf(OTHER, "c0").length`) === 1, "a rivalry you start replaces the school's rivalry from the seed");
  ok(g("JSON.stringify(NAMES.x)") === `[["c3","c140"]]`, "a swap is kept for next season");
  const out = g("namesText()");
  ok(/school c0: Alabama \/ Crimson Tide \/ BAMA \/ prestige 95 \/ color Crimson/.test(out) && /rivalry c0 c1: The Iron Bowl/.test(out) && /swap c3 c140/.test(out), "your list has prestige, colors, rivalries and swaps");
  // A list loaded into another career's world brings all of it
  const s2 = fresh();
  s2.g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Kim", "Lee", "qb", "bal", "bal"); newSeason(91, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[1]);`);
  ok(s2.g(`loadNamesText(${JSON.stringify(out)})`) === 5 && s2.g("OTHER.schools.c0.trad") === 95 && s2.g(`rvNow("c0", "c1").nm`) === "The Iron Bowl", "the list loads into another career, prestige and rivalries too");
  // Typing on the names screen
  g(`typed("nm|s|p|c5", "8"); typed("nm|s|p|c5", "88")`);
  ok(g("OTHER.schools.c5.trad") === 88 && g("NAMES.s.c5.p") === 88, "prestige typed on the names screen applies as you type");
  const own = g("SEASON.schools.d1s2.colorName");
  g(`typed("nm|s|k|d1s2", "${own === "Gold" ? "Navy" : "Gold"}")`);
  ok(g("SEASON.schools.d1s2.colorName") !== own && g("SEASON.schools.d1s2.colorName0") === own, "a color from the list");
  g(`typed("nm|s|k|d1s2", "${own}")`);
  ok(g("SEASON.schools.d1s2.colorName") === own && !(g("NAMES.s.d1s2") || {}).k, "and back to the school's own");
  const myTrad = g("mySchool().trad"), myLen = g("mySchool().players.length"), myOvr = g("mySchool().players[0].r.spd");
  g(`typed("nm|s|p|${g("SEASON.myId")}", "90")`);
  ok(g("mySchool().trad") === 90 && g("mySchool().players.length") === myLen && g("mySchool().players[0].r.spd") === myOvr && myTrad !== 90, "your own school takes the prestige, and keeps its players");
  ok(g(`colorByName("Burnt orange")[1]`) === "Orange" && g(`colorByName("light blue")[1]`) === "Columbia blue" && !g(`colorByName("plaid")`), "colors by their names, and common names for them");
  // The screens
  ["col", "hs", "pro", "bowls", "riv", "swap", "find"].forEach(tab => ok(g(`(() => { APP.nm = { tab: "${tab}", conf: "k0", dist: 1, cls: "1A", rlv: "col" }; return vNames(); })()`).length > 500, `the names screen's ${tab} tab`));
  const col = g(`(() => { APP.nm = { tab: "col", lvl: "P4", conf: "k0" }; return vNames(); })()`);
  ok(/Prestige, 1 to 99 \(now 95/.test(col) && /<select id="nm-c0-k"/.test(col) && /Scoreboard abbreviation/.test(col), "each school has a prestige box and a color list");
  const top = g(`(() => { APP.nm = { tab: "col" }; return vNames(); })()`), at = t => top.indexOf(t);
  ok(at("made-up names") > 0 && at('id="namesfile"') > at("made-up names") && at("Names from another save slot") > at('id="namesfile"') && at("Download my names") > at("Names from another save slot") && at("Download the template") > at("Download my names") && at("Rename by hand") > at("Download the template") && at("Paste a list of names") > at("Rename by hand") && at("Copy the whole template") > at("Paste a list of names"), "the names screen in order: a file to upload, another slot's names, downloads, renaming by hand, then pasting and copying");
  // Rivalries and swaps on the names screen
  g(`APP.nm = { tab: "riv", rlv: "hs", cls: "1A", dist: 1 }`);
  ok(/Rivalry: .+ and .+/.test(g("vNames()")) && /Name of the game/.test(g("vNames()")), "the Rivalries tab: each rivalry's name and series");
  const [h1, h2] = g(`[classDistricts("2A")[0].ids[0], classDistricts("2A")[3].ids[2]]`);
  g(`APP.nm.two = { a: "${h1}", b: "${h2}", q: "" }; APP.nm.rname = "The Bell Game"`);
  F.act("nmrstart");
  ok(g(`rvNow("${h1}", "${h2}").nm`) === "The Bell Game" && /Rivals now/.test(g("nmMsg")), "starting a rivalry between two high schools whose districts meet");
  g(`APP.nm.two = { a: "${h1}", b: "${g(`classDistricts("2A")[5].ids[0]`)}", q: "" }`);
  F.act("nmrstart");
  ok(/districts that play each other/.test(g("nmMsg")), "but not between districts that don't meet");
  g(`APP.nm = { tab: "swap", two: { a: null, b: null, q: "lake" } }`);
  ok(/Search for the first program/.test(g("vNames()")), "Realignment: a search for two programs");
}

// ---- Rivalries in the schedules, swaps, and the history after a season ----
{
  const { g } = fresh();
  startHS(g, 777);
  ok(g(`rvList("hs", SEASON.world).pairs.length`) === 192 && g(`rvList("col", SEASON.world).pairs.length`) === 335 && g(`rvList("pro", SEASON.world).pairs.length`) === 16, "rivalries from the seed: every high school, college pairs in and across conferences, two pairs in each pro division");
  ok(g(`SEASON.weeks[0].games.every(gm => rvPairIn(SEASON, gm.h, gm.a))`), "high school rivals meet in week 1");
  ok(g(`paperSchedule("4A")[0].games.every(gm => rvPairIn(SEASON, gm.h, gm.a))`), "in every class");
  const confLast = g(`(() => { const W = OTHER; const bad = []; rvList("col", W.world).pairs.forEach(r => { const a = W.schools[r.a], b = W.schools[r.b]; if (!a.conf || a.conf !== b.conf) return; const n = W.confs.find(c => c.id === a.conf).ids.length; const wk = W.weeks.find(w => w.games.some(gm => (gm.h === r.a && gm.a === r.b) || (gm.h === r.b && gm.a === r.a))); if (!wk || wk.n !== 12) bad.push(r.a); }); return bad.length; })()`);
  ok(confLast === 0, "college rivals in one conference meet in the last week of conference play");
  const ncWeek = g(`(() => { const W = OTHER; const bad = []; rvList("col", W.world).pairs.forEach(r => { const a = W.schools[r.a], b = W.schools[r.b]; if (a.conf && a.conf === b.conf) return; const wk = W.weeks.find(w => w.games.some(gm => (gm.h === r.a && gm.a === r.b) || (gm.h === r.b && gm.a === r.a))); if (!wk || wk.n !== rvWeekOf(rvKey(r.a, r.b))) bad.push(r.a); }); return bad.length; })()`);
  ok(ncWeek === 0, "and rivals in different conferences meet in their week, 1 to 3, every year");
  // (as before rivalries, now and then a program is left with a second bye: a few in a thousand)
  ok(g(`(() => { const W = OTHER, c = {}; W.weeks.slice(0, 12).forEach(wk => wk.games.forEach(gm => { c[gm.h] = (c[gm.h] || 0) + 1; c[gm.a] = (c[gm.a] || 0) + 1; })); const v = Object.keys(W.schools).map(id => c[id] || 0); return v.every(x => x >= 9 && x <= 12) && v.filter(x => x >= 11).length >= v.length - 4; })()`), "college programs still play 11 or 12 games");
  // A swap, from next season
  g(`addSwap("c3", "c140")`);
  const [c3conf, c140conf] = [g("OTHER.schools.c3.conf"), g("OTHER.schools.c140.conf")];
  ok(g("OTHER.schools.c3.conf") === c3conf, "a swap waits for the next season");
  playOut(g);
  ok(g("SEASON.phase") === "over", "the season is played out");
  g(`act("offseason")`);
  ok(!g("SEASON.histErr") && !g("OTHER.histErr") && !g("THIRD.histErr"), `the season goes in every world's history without an error (${g("SEASON.histErr") || g("OTHER.histErr") || g("THIRD.histErr") || ""})`);
  ok(g("Object.keys(SEASON.hist.p).length") === 384 && g("Object.keys(OTHER.hist.p).length") === 670 && g("Object.keys(THIRD.hist.p).length") === 32, "every program's season is in the books");
  const me = g("SEASON.myId"), P = g(`SEASON.hist.p["${me}"]`), r = g(`SEASON.results["${me}"]`);
  ok(P.w === r.w && P.l === r.l && P.s.length === 1 && P.s[0][0] === 2026 && P.co.length === 1 && P.co[0][0] === "Pat Ruiz" && P.co[0][6] === 1, "your program: its record, the season's line, and you as its coach");
  const champ = g("SEASON.champs['1A']");
  ok(g(`SEASON.hist.p["${champ}"].ch`).includes(2026) && /C/.test(g(`SEASON.hist.p["${champ}"].s[0][4]`)) && g(`SEASON.hist.p["${champ}"].pw`) === 4, "the state champion: a title, and four playoff wins");
  const aw = g("SEASON.hist.aw[0]");
  ok(aw && aw.y === 2026 && aw.l.length === 12 && aw.l.filter(a => /^poy:/.test(a[0])).length === 6 && aw.l.filter(a => /^coy:/.test(a[0])).length === 6, "awards: a Player and a Coach of the Year in each class");
  ok(g("OTHER.hist.aw[0].l.length") === 8 && g("THIRD.hist.aw[0].l.map(a => a[0]).join()") === "mvp,opoy,dpoy,roy,coach", "in each college division, and the pros' five");
  ok(g(`awardName("poy:3A")`) === "Class 3A Player of the Year" && g(`awardName("coy:FBS")`) === "FBS Coach of the Year" && g(`awardName("mvp")`) === "Most Valuable Player", "award names");
  ok(g("Object.keys(SEASON.hist.rv).length") === 192 && g("Object.values(SEASON.hist.rv).every(o => o.a + o.b + o.t >= 1)"), "every high school rivalry's game is in its series, other classes too");
  ok(g("Object.keys(OTHER.hist.rv).length") >= 330 && g("Object.keys(THIRD.hist.rv).length") === 16, "and the college and pro series");
  const rb = g(`SEASON.hist.rb["${me}"]`);
  ok(rb && Object.keys(rb.g).length >= 4 && Object.keys(rb.s).length >= 4 && Object.keys(rb.c).length >= 4 && rb.g.tk[0][0] >= rb.g.tk[rb.g.tk.length - 1][0], "your record book: single games, seasons and careers, best first");
  ok(g(`/lead the series|series is tied/.test(rvSeriesText(SEASON, "${me}", rvRivalsOf(SEASON, "${me}")[0].id))`), "the series, in words");
  // The year turns: the swap takes effect, the rivalry week stays
  g(`(() => { const M = SEASON.market; if (M && !M.done) { M.done = true; M.stage = "done"; } })()`); g(`act("nextyear")`);
  ok(g("SEASON.year") === 2027 && g("OTHER.year") === 2027, "the next season");
  ok(g("OTHER.schools.c3.conf") === c140conf && g("OTHER.schools.c140.conf") === c3conf && g("OTHER.schools.c3.cls") === "FCS" && g("OTHER.schools.c140.cls") === "P4", "the swap took effect: conference and level");
  ok(g("OTHER.confs.every(c => c.ids.every(id => OTHER.schools[id].conf === c.id))") && g("OTHER.confs[0].ids.length") === 17 && g(`OTHER.confs[0].ids.includes("c140") && !OTHER.confs[0].ids.includes("c3")`), "every conference keeps its size");
  ok(g(`SEASON.hist.p["${me}"].s.length`) === 1 && g("OTHER.hist === OTHER.hist && Object.keys(OTHER.hist.p).length") === 670, "the history carries into the new season");
  const lv = g(`rosterAt(OTHER.schools.c3, OTHER.year).players.length`);
  ok(lv > 60, `a program that moved down keeps the roster it had (${lv} players)`);
  g(`undoSwap(0)`);
  g(`colApplySwaps(OTHER)`);
  ok(g("OTHER.schools.c3.conf") === c3conf && g("OTHER.schools.c140.conf") === c140conf, "a swap taken back puts them back when a season starts");
  // The screens
  ["champs", "awards", "programs", "rivals", "books"].forEach(tab => ok(g(`(() => { APP.hi = { tab: "${tab}", lv: "hs" }; return vHistory(); })()`).length > 300, `the history's ${tab} tab`));
  ok(new RegExp(`2026: ${g(`SEASON.history.find(x => x.cls === "1A").name`)}`).test(g(`(() => { APP.hi = { tab: "champs", lv: "hs", cls: "1A" }; return vHistory(); })()`)), "champions by year");
  ok(/Player of the Year/.test(g(`(() => { APP.hi = { tab: "awards", lv: "hs" }; return vHistory(); })()`)), "awards by year");
  const page = g(`(() => { APP.prog = "${me}"; return vProgram(); })()`);
  ok(/All time/.test(page) && /since 2026/.test(page) && /Rivalries/.test(page) && /Coaches/.test(page) && /Pat Ruiz \(you\)/.test(page) && /Recent seasons/.test(page) && /data-a="rbook"/.test(page), "a program's page: all time, rivalries, coaches, recent seasons and the record book");
  ok(/Single games/.test(g("vRecordBook()")) && /Tackles/.test(g("vRecordBook()")), "the record book");
}

// ---- Your non-conference schedule, starting anywhere, and the 2026 playoff ----
{
  const { g, F } = fresh();
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots(); APP.coachDraft = newDraft(); APP.screen = "newcoach";`);
  ok(/Where to start/.test(g("vNewCoach()")) && /The full climb/.test(g("vNewCoach()")), "creating a coach: where to start");
  F.typed("first", "Kim"); F.typed("last", "Lee"); F.act("cstart", { v: "any" }); F.act("makecoach");
  ok(g("APP.screen") === "pickany" && /Pick your first job/.test(g("vPickAny()")), "anywhere: on to any job");
  F.act("palv", { v: "pro" }); F.act("padv", { v: "pd0" });
  ok((g("vPickAny()").match(/data-a="takeany"/g) || []).length === 4, "by level and division");
  F.act("palv", { v: "col" }); F.act("pacl", { v: "P4" }); F.act("pacf", { v: "k0" });
  F.act("takeany", { v: "c0" });
  ok(g("APP.screen") === "season" && g("SEASON.lvl") === "col" && g("SEASON.myId") === "c0" && g("SEASON.phase") === "preseason", "a power program's head coach, at camp");
  ok(g("CAREER.crep") >= 65 && g("CAREER.job.lvl") === "col" && g("CAREER.job.pay") >= 4000000 && !!g("SEASON.rec"), "with a reputation at the bar, a contract and a recruiting board");
  ok(g("OTHER && !OTHER.lvl") && !g("OTHER.myId") && g("Object.values(OTHER.schools).filter(isFull).length") === 0, "the high schools go back to paper");
  playOut(g);
  // The 2026 playoff
  const field = g(`SEASON.post.FBS.seeds`), g5 = g(`(() => { const ranks = colRanks(COL_TITLE_WEEK); return Object.keys(SEASON.schools).filter(id => SEASON.schools[id].cls === "G5" && SEASON.schools[id].conf).sort((a, b) => ranks[a] - ranks[b])[0]; })()`);
  ok(field.length === 12 && field.includes(g5), "the 12-team playoff has the best-ranked team from the other FBS conferences");
  ok(g(`SEASON.confs.filter(c => c.cls === "P4").every(c => SEASON.post.FBS.seeds.includes(confChamp(c.id)))`), "and the four power conference champions");
  const ind = g(`Object.keys(SEASON.schools).find(id => SEASON.schools[id].cls === "P4" && !SEASON.schools[id].conf)`);
  ok(g(`colRanks(COL_TITLE_WEEK)["${ind}"]`) > 12 || field.includes(ind), "a power independent in the top 12 is in");
  g(`act("offseason")`);
  g(`(() => { const M = SEASON.market; M.done = true; M.stage = "done"; })()`);
  ok(g("ncOpen()") && /Next season's schedule/.test(g("vCOffseason()")), "the offseason screen: next season's schedule");
  F.act("ncsched");
  ok(g("APP.screen") === "ncsched" && /Next season's non-conference games/.test(g("vNcSched()")), "the schedule screen");
  const N = g(`(() => { const N = ncNext(); return { weeks: ncWeeks(N, "c0"), lock: N.lock.c0 || null }; })()`);
  ok(N.weeks.length >= 2 && N.weeks.every(w => w >= 1 && w <= 3) && (!N.lock || !N.weeks.includes(N.lock.w)), `the open weeks are before conference play, and a rivalry week is locked (${N.weeks})`);
  // (one that's free both weeks: a rivalry game or a move up can take any one program out)
  const fcs = g(`(() => { const N = ncNext(); return SEASON.confs.filter(c => c.cls === "FCS").flatMap(c => c.ids).find(id => N.T.cls[id] === "FCS" && [${N.weeks.slice(0, 2)}].every(w => !ncCheck(N, "c0", id, w, ncPlan()).why)); })()`);
  ok(g(`ncCheck(ncNext(), "c0", "${fcs}", ${N.weeks[0]}, ncPlan()).home`) === "home", "an FCS program comes to you");
  ok(/in your conference/.test(g(`ncCheck(ncNext(), "c0", "c1", ${N.weeks[0]}, ncPlan()).why`)), "not a conference mate");
  ok(/don't play/.test(g(`ncCheck(ncNext(), "c0", Object.keys(SEASON.schools).find(id => SEASON.schools[id].cls === "D3"), ${N.weeks[0]}, ncPlan()).why`)), "and not a Division III program");
  F.act("ncweek", { v: String(N.weeks[0]) });
  F.act("ncset", { v: fcs, t: "1" });
  const p4 = g(`(() => { const N = ncNext(); return Object.keys(SEASON.schools).find(id => SEASON.schools[id].cls === "P4" && N.T.conf[id] !== N.T.conf.c0 && !ncCheck(N, "c0", id, ${N.weeks[1]}, SEASON.nc).why); })()`);
  ok(/Week \d: at the /.test(g(`ncPick(${N.weeks[1]}, "${p4}", false)`)), "a power program away");
  ok(/already on your schedule/.test(g(`ncCheck(ncNext(), "c0", "${fcs}", ${N.weeks[1]}, SEASON.nc).why`)), "a team only once");
  F.act("back");
  g(`act("nextyear")`);
  ok(g("SEASON.year") === 2027 && g(`(() => { const gm = myGameIn(${N.weeks[0]}); return gm && gm.h === "c0" && gm.a === "${fcs}"; })()`) && g(`(() => { const gm = myGameIn(${N.weeks[1]}); return gm && gm.h === "${p4}" && gm.a === "c0"; })()`), "next season's schedule has your picks, home and away");
  ok(g(`[1, 2, 3].every(n => !!myGameIn(n))`), "and your athletic director filled the rest");
  ok(g(`SEASON.hist.p.c0.s[0][0]`) === 2026 && g(`SEASON.hist.p.c0.co[0][0]`) === "Kim Lee", "your program's history");
  // A save and a load keep it all
  const save = g("JSON.stringify(currentSave())"), s2 = fresh();
  s2.g(`(() => { const d = upgradeSave(JSON.parse(${JSON.stringify(save)})); applySave(d); })()`);
  ok(s2.g("SEASON.hist.p.c0.w") === g("SEASON.hist.p.c0.w") && s2.g("Object.keys(SEASON.hist.rv).length") === g("Object.keys(SEASON.hist.rv).length") && s2.g("SEASON.hist.aw.length") === 1, "a save brings the history with it");
}
{
  // Start anywhere: a 6A school in another district, and a pro team
  const { g, F } = fresh();
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots(); APP.coachDraft = newDraft(); APP.screen = "newcoach";`);
  F.typed("first", "Jo"); F.typed("last", "Ray"); F.act("makecoach");
  ok(g("APP.screen") === "pick" && /Start anywhere/.test(g("vPick()")), "the full climb's pick offers starting anywhere instead");
  F.act("pickany");
  const id = g(`classDistricts("6A")[5].ids[2]`);
  ok(g(`startAt("${id}")`) && g("SEASON.myId") === id && g("SEASON.cls") === "6A" && g("SEASON.district") === 6 && g("SEASON.phase") === "preseason", "a 6A school in District 6");
  ok(g(`SEASON.districts[5].ids.every(x => isFull(SEASON.schools[x]))`) && g(`classDistricts("1A").flatMap(d => d.ids).every(x => !isFull(SEASON.schools[x]))`), "its district comes in full, and the 1A district goes back to paper");
  ok(g(`SEASON.weeks.slice(3, 10).every(w => w.games.every(gm => SEASON.schools[gm.h].cls === "6A"))`) && !!g("myGameIn(1)"), "with the 6A schedule");
  ok(g("CAREER.rep") >= 76 && g("CAREER.job.pay") === g(`stipendOf(SEASON.schools["${id}"])`), "and a reputation at the 6A bar");
  const t = fresh();
  t.g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); newCareer("Al", "Fox", "qb", "bal", "bal"); newSeason(55, 2026);`);
  ok(t.g(`startAt("p9")`) && t.g("SEASON.lvl") === "pro" && t.g("SEASON.myId") === "p9" && t.g("CAREER.job.lvl") === "pro" && !t.g("CAREER.job.ctl") && t.g("CAREER.prep") >= 20, "a pro team, with the general manager running the roster");
}
{
  // Prestige in a brand-new career in the world, and the playoff rule with a forced field
  const { g } = fresh();
  g(`NAMES = normNames({ s: { c40: { p: 97 }, d1s1: { p: 12 } } })`);
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Al", "Fox", "qb", "bal", "bal"); newSeason(1234, 2026);`);
  ok(g("OTHER.schools.c40.trad") === 97 && g("OTHER.schools.c40.pEd") === 97 && g("SEASON.schools.d1s1.trad") === 12, "a new career starts every school at its prestige");
  const W = `inWorld(OTHER, () => { colSeasonOnPaper(); return 1; })`;
  g(W);
  const r = g(`(() => { const ranks = colRanks(COL_TITLE_WEEK); const fbs = Object.keys(OTHER.schools).filter(id => divOf(OTHER.schools[id]) === "FBS"); const g5 = fbs.filter(id => OTHER.schools[id].cls === "G5" && OTHER.schools[id].conf).sort((a, b) => ranks[a] - ranks[b])[0]; return { g5, champ: OTHER.confs.filter(c => c.cls === "G5").some(c => inWorld(OTHER, () => confChamp(c.id)) === g5), inField: OTHER.post.FBS.seeds.includes(g5) }; })()`.replace(/colRanks\(/g, "inWorld(OTHER, () => colRanks(").replace(/COL_TITLE_WEEK\)/, "COL_TITLE_WEEK))"));
  ok(r.inField, `the best-ranked team from the other FBS conferences is in the playoff${r.champ ? "" : ", conference champion or not"}`);
}

{
  // A save left on the top 25 that's no longer in college opens on the season, not a crash
  const { g } = fresh();
  startHS(g, 77);
  g(`APP.screen = "top25"; APP.screen = startScreen()`);
  ok(g("APP.screen") !== "top25" && g("SCREENS[APP.screen]().length") > 100, `a high school save left on the top 25 opens on ${g("APP.screen")}`);
}

{
  // A pro coach who wins it all sees his season summary (it once crashed the game on opening)
  const { g } = fresh();
  g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots(); newCareer("Al","Fox","qb","bal","bal"); newSeason(55, 2026); startAt("p9"); act("offseason"); (() => { const M = SEASON.market; if (M && !M.done) { M.done = true; M.stage = "done"; } })(); act("nextyear");`);
  g(`if (SEASON.phase === "preseason") { SEASON.phase = "regular"; SEASON.camp = 0; } for (let i = 0; i < 40 && SEASON.phase !== "over"; i++) { const gm = myGameIn(SEASON.week); if (gm && !played(gm)) simMyGame(); finishWeek(); } SEASON.champion = SEASON.myId; recordCareerSeason();`);
  let html = "";
  try { html = g(`APP.screen = "summary"; APP.screen = startScreen(); SCREENS[APP.screen]()`); } catch (e) { html = String(e.message); }
  ok(new RegExp(`${g("PRO_BOWL")} champions`).test(html), "a pro champion's season summary names the title game");
}

// ---- Pasting a list: what it read, and the lines it couldn't ----
(async () => {
  const { g, F } = fresh();
  startHS(g, 4242);
  g(`APP.screen = "names"; APP.nm = { tab: "col" }; nmImport = ${JSON.stringify("school c7: Ole Miss / Rebels\nnonsense")}`);
  F.act("nmload");
  await new Promise(r => setTimeout(r, 20));
  ok(/Loaded 1 line\. Changed: 1 college\. 1 line couldn't be read/.test(g("nmMsg")) && /Lines the game couldn(&#39;|')t read/.test(g("vNames()")) && /Line 2: it isn(&#39;|')t in a form/.test(g("vNames()")), `after loading, what it changed and the lines it couldn't read (${g("nmMsg")})`);
  ok(g("nmImport") === "" && g("OTHER.schools.c7.town") === "Ole Miss", "and the box empties for the next list");
  console.log(`${checks - fails}/${checks} checks passed`);
  if (fails) process.exit(1);
})();
