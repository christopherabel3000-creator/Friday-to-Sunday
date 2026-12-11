// Milestone 9: your worlds, five careers, a coach's age, retirement, the coaches page and the next coach.
// Usage: node tests/legacy.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const G = { TextEncoder, TextDecoder, CompressionStream, DecompressionStream, Response, Blob, btoa, atob };
const fresh = () => { const sb = load({ globals: G }); return { sb, g: sb.__get, F: sb.__fts }; };
// A new career through the screens: name, age, world ("new" or a world's id)
function makeCoach(g, F, first, last, age, world) {
  g(`APP.coachDraft = newDraft(); APP.screen = "newcoach"`);
  F.typed("first", first); F.typed("last", last); F.typed("dage", String(age));
  if (world) F.act("lgworldpick", { v: world });
  F.act("makecoach");
}

(async () => {
  // ---- Worlds: two careers in one world get the same schools, and renames go to the world ----
  {
    const { g, F } = fresh();
    g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readWorlds(); readSlots();`);
    makeCoach(g, F, "Pat", "Ruiz", 41, "new");
    ok(g("APP.screen") === "pick" && g("SEASON.phase") === "pick", "a new coach goes to the pick");
    ok(g("WORLDS.length") === 1 && g("CAREER.world") === g("WORLDS[0].id") && g("WORLDS[0].name") === "World 1", "a brand-new world is saved as World 1");
    ok(g("SEASON.world") === g("WORLDS[0].seed"), "and the career is built from its seed");
    ok(g("coachAge(CAREER.coach)") === 41 && g("CAREER.coach.born") === g("SEASON.year") - 41, "the coach is the age you gave him");
    const sid = "c0", town = g(`colWorld().schools.c0.town`);
    g(`renameSchool("${sid}", "t", "Lakeshore State"); renameSchool("${sid}", "m", "Panthers")`);
    ok(g(`WORLDS[0].names.s.c0.t`) === "Lakeshore State", "a rename goes into the world");
    const wid = g("WORLDS[0].id");
    // A second career in the same world, in another slot
    ok(g(`newInSlot(2)`) && g("APP.slot") === 2 && g("APP.screen") === "newcoach" && !g("CAREER"), "a new career in slot 2 puts career 1 away");
    ok(g("SLOTS[1] && SLOTS[1].coach") === "Coach Pat Ruiz" && g("SLOTS[1].age") === 41 && g("SLOTS[1].world") === wid, "the Careers screen knows career 1: coach, age, world");
    makeCoach(g, F, "Lee", "Moss", 55, wid);
    ok(g("CAREER.world") === wid && g("SEASON.world") === g("WORLDS[0].seed") && g("WORLDS.length") === 1, "career 2 starts in the same world");
    ok(g(`colWorld().schools.c0.town`) === "Lakeshore State" && g(`colWorld().schools.c0.town0`) === town, "with the same schools and the world's names");
    ok(/Career 1/.test(g("vCareers()")) && /Coach Pat Ruiz, 41/.test(g("vCareers()")) && /playing now/.test(g("vCareers()")), "the Careers screen lists both");
    ok(/Careers 1 and 2/.test(g("vCareers()")) && !/data-a="lgwdel"/.test(g("vCareers()")), "a world in use says which careers, and can't be deleted");
    // Switching back to career 1
    let msg = await new Promise(res => g(`switchSlot`)(1, res));
    ok(g("APP.slot") === 1 && g("CAREER.coach.last") === "Ruiz" && /Playing career 1/.test(msg), "switching to career 1 brings it back");
    ok(g("SLOTS[2] && SLOTS[2].coach") === "Coach Lee Moss", "and puts career 2 away");
    msg = await new Promise(res => g(`switchSlot`)(2, res));
    ok(g("APP.slot") === 2 && g("CAREER.coach.last") === "Moss", "and back again");
    ok(g(`deleteSlot(1)`) && !g("SLOTS[1]"), "a career put away can be deleted");
    ok(!g(`deleteSlot(2)`), "but not the one you're playing");
    // World codes
    const code = await g(`encodeWorld(WORLDS[0])`);
    ok(/^FTW1Z?\./.test(code), "a world code starts with FTW1");
    const r = await g(`decodeWorld`)(code);
    ok(r.world && r.world.seed === g("WORLDS[0].seed") && r.world.names.s.c0.t === "Lakeshore State", "and reads back as the same world, names and all");
    const again = g(`takeWorld`)(r.world);
    ok(g("WORLDS.length") === 1 && /Updated/.test(again.msg), "loading a world you have updates it instead of adding a copy");
    const other = g(`takeWorld`)({ id: null, name: "Shared world", seed: 99, names: { s: {}, c: { k1: "Heartland" }, b: {}, l: {} } });
    ok(g("WORLDS.length") === 2 && g(`worldById("${other.id}").name`) === "Shared world", "a new world is added");
    ok(g(`deleteWorld("${other.id}")`) && g("WORLDS.length") === 1, "a world no career uses can be deleted");
    ok((await g(`decodeWorld`)("hello")).err, "a bad world code says so");
  }

  // ---- Before Milestone 9: a save becomes career 1 in My world, with its names, and its coach is 35 ----
  {
    const { g } = fresh();
    g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); CAREER = null; newCareer("Old", "Timer", "qb", "bal", "bal"); newSeason(4040, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]); NAMES = normNames({ s: { c0: { t: "Old U" } } });`);
    const sv = g(`(() => { const s = JSON.parse(JSON.stringify(currentSave())); s.build = 20; delete s.world; delete s.app.slot; delete s.career.coach.born; delete s.career.world; return s; })()`);
    const u = g("upgradeSave")(sv);
    ok(u.career.coach.born === 2026 - 35, "an older save's coach is 35 in his first season");
    g(`WORLDS = []; worldsRead = true;`);
    g("applySave")(u);
    ok(g("WORLDS.length") === 1 && g("WORLDS[0].name") === "My world" && g("WORLDS[0].seed") === 4040 && g("WORLDS[0].names.s.c0.t") === "Old U", "and its world is My world, with the names it had");
  }

  // ---- Retirement in high school: the coaches page and the next coach ----
  {
    const { g, F } = fresh();
    g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readWorlds(); readSlots();`);
    makeCoach(g, F, "Sam", "Hale", 60, "new");
    const first = g("SEASON.districts[SEASON.district - 1].ids[2]");
    F.act("takejob", { v: first });
    const y0 = g("SEASON.year");
    g(`simSeason(); act("offseason")`);
    g(`APP.screen = "coach"`);
    ok(/Age 60/.test(g("vCoach()")) && /Retire at the end of this season/.test(g("vCoach()")), "the coach's page shows his age and the retirement button");
    F.act("lgretire");
    ok(g("CAREER.retire") == null, "retiring takes a second tap");
    F.act("lgretire");
    ok(g("CAREER.retire") === y0 && /Keep coaching instead/.test(g("vCoach()")), "then he retires after this season, and can take it back");
    F.act("lgunretire"); ok(g("CAREER.retire") == null, "keep coaching");
    F.act("lgretire"); F.act("lgretire");
    g(`autoMarket(); runNextYear()`);
    ok(g("APP.screen") === "retired" && g("CAREER.wait") === true, "when the year turns, he retires");
    ok(g("SEASON.year") === y0 + 1 && g("SEASON.phase") === "pick" && g("SEASON.cls") === "1A" && !g("SEASON.myId"), "the next coach waits at a 1A pick, in the new year");
    ok(g(`Object.values(SEASON.schools).every(s => !isYou(s.coach) || s.coach === CAREER.coach) && !Object.values(SEASON.schools).some(s => s.coach && s.coach.first === "Sam" && s.coach.last === "Hale")`), "his old school has a new coach");
    ok(g(`SEASON.districts[SEASON.district - 1].ids.every(id => isFull(SEASON.schools[id]))`), "the pick's eight schools are in full");
    const h = g("CAREER.hall[0]");
    ok(h && h.last === "Hale" && h.age === 60 && h.seasons.length === 1 && h.from === y0 && h.to === y0, "he's on the coaches page: retired at 60 after one season");
    ok(/Sam Hale retires/.test(g("vRetired()")) && /Create the next coach/.test(g("vRetired()")), "the retirement screen");
    F.act("lgnext");
    ok(g("APP.screen") === "newcoach" && /The next coach/.test(g("vNewCoach()")) && !/A brand-new world/.test(g("vNewCoach()")), "creating the next coach: no world to pick");
    F.typed("first", "Jo"); F.typed("last", "Hale"); F.typed("dage", "28");
    F.act("makecoach");
    ok(g("APP.screen") === "pick" && !g("CAREER.wait") && g("CAREER.hall.length") === 1 && g("CAREER.seasons.length") === 0 && (g("CAREER.xp") || 0) === 0, "the next coach starts fresh, with the coaches page kept");
    ok(g("coachAge(CAREER.coach)") === 28, "at the age you gave him");
    const pick = g("SEASON.districts[SEASON.district - 1].ids[0]");
    F.act("takejob", { v: pick });
    ok(g("SEASON.myId") === pick && g("SEASON.phase") === "preseason" && g("mySchool().coach") === g("CAREER.coach"), "he takes a 1A job and camp starts");
    g(`APP.screen = "coaches"`);
    const page = g("vCoaches()");
    ok(/Jo Hale/.test(page) && /Sam Hale/.test(page) && page.indexOf("Jo Hale") < page.indexOf("Sam Hale"), "the coaches page: the coach now first, then the retired one");
    F.act("lgrec", { v: "0" });
    ok(g("APP.screen") === "coachrec" && /Season by season/.test(g("vCoachRec()")), "a retired coach's seasons");
    g(`simSeason(); act("offseason"); autoMarket(); runNextYear()`);
    ok(g("coachAge(CAREER.coach)") === 29 && g("APP.screen") !== "retired", "a year on he's 29, still coaching");
    // A save at the pick between coaches loads back to the retirement screen
    ok(g(`(() => { const u = upgradeSave(JSON.parse(JSON.stringify(currentSave()))); return u.career.hall.length === 1; })()`), "the coaches page is in the save");
  }

  // ---- Retirement from college: the state comes back in full ----
  {
    const { g } = fresh();
    g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readWorlds(); readSlots(); CAREER = null; newCareer("Pat", "Reyes", "qb", "bal", "bal"); CAREER.world = addWorld({ name: "T", seed: 78, names: {} }).id; newSeason(78, 2026); CAREER.coach.born = 1970; pickSchool(SEASON.districts[SEASON.district - 1].ids[1]);`);
    g(`CAREER.rep = 90; simSeason(); act("offseason"); if (APP.screen === "signing") act("adreview"); act("carousel"); act("market")`);
    const cid = g(`hcJobs().find(id => isCollege(jobSchool(id).cls))`);
    g(`SEASON.market.offer = "${cid}"; act("accept"); act("nextyear")`);
    ok(g("SEASON.lvl") === "col" && g("SEASON.myId") === cid, "coaching in college");
    g(`setRetire(true); simSeason(); act("offseason"); autoMarket(); runNextYear()`);
    ok(g("APP.screen") === "retired" && g("SEASON.lvl") == null && g("SEASON.phase") === "pick" && g("SEASON.cls") === "1A", "retiring from college: the next coach waits at a 1A pick in the state");
    ok(g("OTHER.lvl") === "col" && !g("OTHER.myId") && g(`!isYou(OTHER.schools["${cid}"].coach)`) && g(`Object.values(OTHER.schools).every(s => !isFull(s))`), "the college world goes on, on paper, with a new coach at his program");
    ok(g("CAREER.hall[0].seasons.length") === 2 && g("CAREER.hall[0].schools.length") === 2 && g("CAREER.hall[0].age") === 2027 - 1970, "his record covers both jobs");
    g(`APP.coachDraft = newDraft(); APP.coachDraft.first = "Al"; APP.coachDraft.last = "Fry"; makeCoachNow()`);
    g(`pickSchool(SEASON.districts[SEASON.district - 1].ids[0])`);
    ok(g("SEASON.phase") === "preseason" && g("mySchool().coach.last") === "Fry", "the next coach takes a high school job");
    g(`simSeason(); SEASON.phase = "offseason"; nextSeason()`);
    ok(g("SEASON.year") === 2029 && g("mySchool().coach.last") === "Fry", "and the world keeps going");
  }

  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
