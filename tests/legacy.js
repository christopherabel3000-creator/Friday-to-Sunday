// Milestone 9: five careers, a coach's age, retirement, the coaches page and the next coach. Milestone 19:
// every career keeps its own names, saves from before that bring theirs along, and names go from one career
// to another, across the two college setups.
// Usage: node tests/legacy.js
const { load } = require("./load.js");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const G = { TextEncoder, TextDecoder, CompressionStream, DecompressionStream, Response, Blob, btoa, atob };
const fresh = () => { const sb = load({ globals: G }); return { sb, g: sb.__get, F: sb.__fts }; };
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setTimeout(r, 0)); };
// A new career through the screens: name, age, and the names it starts with ("own", "keep" or a slot's)
async function makeCoach(g, F, first, last, age, names) {
  g(`APP.coachDraft = APP.coachDraft || newDraft(); APP.screen = "newcoach"`);
  F.typed("first", first); F.typed("last", last); F.typed("dage", String(age));
  if (names) { F.act("lgnames", { v: names }); await settle(); }
  F.act("makecoach");
}
const START = `APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots();`;
// A save as version 1.11 wrote it: its names in a world, which other careers could share
const oldSave = (g, W) => g(`(w => { const s = JSON.parse(JSON.stringify(currentSave())); s.career.world = w.id; s.world = { id: w.id, name: w.name, seed: s.season.world, lay: w.lay }; delete s.names.lay; return s; })`)(W);

(async () => {
  // ---- Every career keeps its own names ----
  {
    const { g, F } = fresh();
    g(START);
    await makeCoach(g, F, "Pat", "Ruiz", 41);
    ok(g("APP.screen") === "pick" && g("SEASON.phase") === "pick", "a new coach goes to the pick");
    ok(g("namesCount()") === 0 && g("NAMES.lay") === 2 && g("colWorld().lay") === 2 && g("CAREER.world") === undefined, "with the game's own names, in the setup every new career has");
    ok(g("coachAge(CAREER.coach)") === 41 && g("CAREER.coach.born") === g("SEASON.year") - 41, "the coach is the age you gave him");
    const seed = g("SEASON.world");
    g(`renameSchool("c0", "t", "Lakeshore State"); renameSchool("c0", "m", "Panthers"); renameSchool("d1s1", "t", "Milton"); setPrestige("c1", "91"); addSwap("c3", "c140")`);
    ok(g("currentSave().names.s.c0.t") === "Lakeshore State" && g("currentSave().world") === undefined, "a rename is kept in the career's save");
    // A second career, in another slot: its own teams, and its own names
    ok(g(`newInSlot(2)`) && g("APP.slot") === 2 && g("APP.screen") === "newcoach" && !g("CAREER"), "a new career in slot 2 puts career 1 away");
    ok(g("SLOTS[1] && SLOTS[1].coach") === "Coach Pat Ruiz" && g("SLOTS[1].age") === 41 && g("SLOTS[1].names") === 4, "the Careers screen knows career 1: coach, age, and how many names it has");
    ok(g("namesCount()") === 0 && g(`draftNm(APP.coachDraft)`) === "own", "a new slot starts with the game's own names");
    ok(/Names from career 1/.test(g("vNewCoach()")) && /Coach Pat Ruiz\. 4 names/.test(g("vNewCoach()")) && !/The names you have now/.test(g("vNewCoach()")), "and can take career 1's");
    await makeCoach(g, F, "Lee", "Moss", 55, "s1");
    ok(g("SEASON.world") !== seed && g(`colWorld().schools.c0.town`) === "Lakeshore State" && g(`hsWorld().schools.d1s1.town`) === "Milton", "career 2 has teams of its own, with career 1's names");
    ok(g(`colWorld().schools.c1.trad`) === 91 && g("NAMES.x.length") === 1, "prestige and conference swaps come along, from the first season");
    g(`renameSchool("c0", "t", "Harbor State"); renameSchool("c5", "t", "Fifth State")`);
    const page = g(`(readSlots(), vCareers())`);
    ok(/Career 1<\/h3>/.test(page) && /Coach Pat Ruiz, 41/.test(page) && /Career 2, playing now/.test(page) && /4 names of its own/.test(page) && /5 names of its own/.test(page), "the Careers screen lists both, with their names");
    ok(/data-a="lgnew" data-v="3">Start career 3/.test(page) && /data-v="5">Start career 5/.test(page) && !/world/i.test(page), "and the empty slots, each with a button to start there");
    let msg = await new Promise(res => g(`switchSlot`)(1, res));
    ok(g("APP.slot") === 1 && g("CAREER.coach.last") === "Ruiz" && /Playing career 1/.test(msg), "switching to career 1 brings it back");
    ok(g("colWorld().schools.c0.town") === "Lakeshore State" && !g("NAMES.s.c5") && g("namesCount()") === 4, "with its own names: a rename in career 2 changed nothing here");
    // Career 2's names, from the names screen, on top of career 1's
    F.act("names");
    ok(/Career 2, Coach Lee Moss, 5 names/.test(g("vNames()")), "the names screen offers career 2's names");
    F.act("nmslot", { v: "s2" });
    ok(/Tap again to load 5 names from career 2/.test(g("vNames()")) && g("NAMES.s.c0.t") === "Lakeshore State", "which take a second tap");
    F.act("nmslot", { v: "s2" }); await settle();
    ok(g("colWorld().schools.c0.town") === "Harbor State" && g("colWorld().schools.c5.town") === "Fifth State" && g("hsWorld().schools.d1s1.town") === "Milton", "they load, and win where both name a team");
    ok(g("NAMES.x.length") === 1 && /Loaded the names from career 2\. Changed: 2 colleges\./.test(g("nmMsg")), "the swap both have isn't made twice, and it says what changed");
    msg = await new Promise(res => g(`switchSlot`)(2, res));
    ok(g("APP.slot") === 2 && g("CAREER.coach.last") === "Moss" && g("namesCount()") === 5, "and back to career 2");
    F.act("careers"); F.act("lgdel", { v: "1" });
    ok(/Tap again to delete career 1 and its 5 names/.test(g("vCareers()")), "deleting a career says its names go too");
    ok(g(`deleteSlot(1)`) && !g("SLOTS[1]"), "a career put away can be deleted");
    ok(!g(`deleteSlot(2)`), "but not the one you're playing");
    // Starting over in the same slot: the names you have now, unless you pick others
    F.act("newcareer"); F.act("newcareer");
    ok(!g("CAREER") && g(`draftNm(APP.coachDraft)`) === "keep" && /The names you have now<\/span><span class="sr-only">\. <\/span><span class="ds">5 names\./.test(g("vNewCoach()")), "starting over keeps the names you have, unless you pick others");
    await makeCoach(g, F, "Al", "Fry", 30);
    ok(g(`colWorld().schools.c0.town`) === "Harbor State", "and the new career has them");
    F.act("newcareer"); F.act("newcareer");
    await makeCoach(g, F, "Bo", "Fry", 30, "own");
    ok(g("namesCount()") === 0 && g(`colWorld().schools.c0.town0`) == null, "or starts with the game's own");
  }

  // ---- The update from 1.11: names that belonged to a world go with every career in it ----
  {
    const { g } = fresh();
    g(`${START} newCareer("Pat", "Ruiz", "qb", "bal", "bal"); newSeason(101, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);`);
    const W1 = { id: "waa", name: "Home State", seed: 101, lay: 2, at: 1, names: { s: { c0: { t: "Lakeshore State" }, c1: { t: "Ridge State" } }, c: { k0: "Big Ten" }, b: {}, l: {}, r: {}, x: [] } };
    const W2 = { id: "wbb", name: "Real names", seed: 7, lay: 1, at: 1, names: { s: { c0: { t: "Ohio State" }, c18: { t: "Clemson" }, c416: { t: "Nowhere U" }, d1s1: { t: "Milton" } }, c: { k0: "Big Ten", k1: "ACC" }, b: {}, l: {}, r: { "c0|c1": "The Game" }, x: [["c0", "c18"]] } };
    const W3 = { id: "wcc", name: "World 3", seed: 9, lay: 2, at: 1, names: { s: {}, c: {}, b: {}, l: {}, r: {}, x: [] } };
    // Career 1 is playing, career 2 is put away, both in Home State; Real names and World 3 have no career
    g(`NAMES = normNames({ s: { c0: { t: "Lakeshore State" } } })`);
    const one = oldSave(g, W1), two = JSON.parse(JSON.stringify(one));
    two.career.coach.last = "Moss"; two.names = { s: { c0: { t: "Lakeshore State" }, c9: { t: "Ninth State" } }, c: {}, b: {}, l: {}, r: {}, x: [] };
    g(`localStorage.setItem(WORLDS_KEY, ${JSON.stringify(JSON.stringify({ at: 1, list: [W1, W2, W3] }))}); localStorage.setItem(slotKey(2), ${JSON.stringify(JSON.stringify(two))});
      localStorage.setItem(SLOTS_KEY, ${JSON.stringify(JSON.stringify({ at: 1, slots: { 2: { coach: "Coach Lee Moss", age: 50, school: "X", seasons: 1, world: "waa", wname: "Home State" } } }))}); localStorage.setItem(SAVE_KEY, ${JSON.stringify(JSON.stringify(Object.assign(one, { at: 5 })))});`);
    g("startNow()");
    ok(g("CAREER.coach.last") === "Ruiz" && g("colWorld().schools.c0.town") === "Lakeshore State" && g("colWorld().schools.c1.town") === "Ridge State" && g("colWorld().confs[0].name") === "Big Ten", "after the update, the career you're playing has every name its world had");
    ok(g("CAREER.world") === undefined && g("namesCount()") === 3, "and they're its own now");
    ok(JSON.stringify(g("nameSources()").map(x => [x.v, x.nm, x.n])) === JSON.stringify([["s2", "career 2", 3], ["wwbb", "Real names", 8]]), `the other career's names can be loaded, and so can a world's that no career was in; an empty one is gone (${JSON.stringify(g("nameSources()"))})`);
    g(`renameSchool("c0", "t", ""); save()`);
    g("startNow()");
    ok(!g("NAMES.s.c0") && g("namesCount()") === 2, "a name cleared after the update stays cleared the next time the game opens");
    await new Promise(res => g("switchSlot")(2, res));
    ok(g("CAREER.coach.last") === "Moss" && g("NAMES.s.c0.t") === "Lakeshore State" && g("NAMES.s.c1.t") === "Ridge State" && g("NAMES.s.c9.t") === "Ninth State" && g("CAREER.world") === undefined, "career 2 brings the world's names and its own the first time it's opened");
    ok(g("nameSources()").some(x => x.v === "s1" && x.n === 2), "and career 1's own count is right");
    // The spare list, from the older college setup, into a career with the newer one
    g(`act("names"); act("nmslot", { v: "wwbb" }); act("nmslot", { v: "wwbb" })`); await settle();
    ok(g("NAMES.s.c17.t") === "Ohio State" && g("NAMES.s.c0.t") === "Clemson" && g("NAMES.c.k1") === "Big Ten" && g("NAMES.c.k0") === "ACC", "names from the older setup go to the matching conference: the 18-school one to the 18-school one");
    ok(g("hsWorld().schools.d1s1.town") === "Milton" && g(`NAMES.r["c17|c18"]`) === "The Game" && g("JSON.stringify(NAMES.x)") === '[["c17","c0"]]', "high schools stay put, and rivalries and swaps follow their schools");
    ok(/older college setup, so 1 college has no spot/.test(g("nmMsg")) && g("nmLost.join()") === "Nowhere U" && /1 college with no spot/.test(g("vNames()")), `and it says which college had no spot (${g("nmMsg")})`);
    g(`act("nmspare", { v: "wbb" }); act("nmspare", { v: "wbb" })`);
    ok(!g("nameSources()").some(x => x.v === "wwbb") && /Deleted the names from Real names/.test(g("nmMsg")), "names kept from a world can be deleted, with a second tap");
    g("readOldWorlds(); sortOldWorlds()");
    ok(!g("nameSources()").some(x => x.v[0] === "w"), "for good");
    // An older save code, on a device that never had its world
    const r = g("checkSave")(JSON.parse(JSON.stringify(Object.assign(one, { world: { id: "wzz", name: "Theirs", seed: 101, lay: 2 }, career: Object.assign({}, one.career, { world: "wzz" }) }))));
    g("adoptSave")(r.save, null);
    ok(g("namesCount()") === 1 && g("NAMES.s.c0.t") === "Lakeshore State" && g("CAREER.world") === undefined, "an older save code brings the names in it");
  }
  // A save from before there were save slots: its coach is 35, and names kept on the device stay
  {
    const { g } = fresh();
    g(`${START} newCareer("Old", "Timer", "qb", "bal", "bal"); newSeason(4040, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]); NAMES = normNames({ s: { c0: { t: "Old U" } } });`);
    const sv = g(`(() => { const s = JSON.parse(JSON.stringify(currentSave())); s.build = 20; delete s.app.slot; delete s.career.coach.born; return s; })()`);
    ok(g("upgradeSave")(JSON.parse(JSON.stringify(sv))).career.coach.born === 2026 - 35, "an older save's coach is 35 in his first season");
    g(`localStorage.setItem(NAMES_KEY, ${JSON.stringify(JSON.stringify({ s: { c0: { t: "Old U" }, c4: { t: "Device U" } } }))}); localStorage.setItem(SAVE_KEY, ${JSON.stringify(JSON.stringify(sv))}); OLD_WORLDS = [];`);
    g("startNow()");
    ok(g("APP.slot") === 1 && g("NAMES.s.c0.t") === "Old U" && g("NAMES.s.c4.t") === "Device U", "and it becomes career 1, with the names it had");
  }

  // ---- Names files: reading them, and the two college setups ----
  {
    const { g, F } = fresh();
    g(START);
    // The two setups line up conference by conference, both ways, with no spot used twice
    const M = JSON.parse(g(`JSON.stringify([[1, 2], [2, 1]].map(([a, b]) => { const m = layMap(a, b), A = colBase(a), B = colBase(b), to = Object.values(m.c); return { all: Object.keys(A.conf).length, placed: to.length, spots: new Set(to).size, moved: m.moved.size, lost: m.lost.size,
      level: Object.keys(m.c).every(id => A.cls[id] === B.cls[m.c[id]]), stay: Object.keys(m.c).every(id => m.moved.has(id) || (A.conf[id] ? m.k[A.conf[id]] : "") === B.conf[m.c[id]]) }; }))`));
    ok(M[0].all === 672 && M[0].placed === 668 && M[0].moved === 42 && M[0].lost === 4 && M[1].all === 670 && M[1].placed === 668, `older to newer: 626 colleges stay with their conference, 42 move and 4 have no spot (${JSON.stringify(M)})`);
    ok(M.every(m => m.placed === m.spots && m.level && m.stay), "every college keeps its level, and no spot is used twice");
    // A template knows its setup, by its own line, by its notes, or by an id only one setup has
    await makeCoach(g, F, "Pat", "Ruiz", 41);
    const t = g(`namesTemplate("all")`);
    ok(/^# College setup 2 /m.test(t) && g("layOfText")(t) === 2 && g("layOfText")(t.replace(/^# College setup.*$/m, "")) === 2, "a template says which setup it's for, and its notes give it away without that");
    const t1 = g(`(() => { const keep = OTHER; OTHER = newColSeason(5, 2026, null, 1); const x = namesTemplate("col"); OTHER = keep; return x; })()`);
    ok(/^# College setup 1 /m.test(t1) && g("layOfText")(t1.replace(/^# College setup.*$/m, "")) === 1, "an older career's too");
    ok(g("layOfText")("conference k66: Far West") === 2 && g("layOfText")("school c671: Last U / Owls") === 1 && g("layOfText")("school c3: Any U / Owls") === 0, "a short list by an id only one setup has, or not at all");
    // Loading a file twice changes nothing the second time, conference moves included
    const list = "school c3: Test State / Testers / TST\nconference k0: Big Ten\nswap c3 c140\nrivalry c0 c13: The Kettle\nleague bowl: Big Show";
    const r1 = g("namesLoad")(list), c1 = g(`JSON.stringify([colTarget(colWorld()).conf.c3, colTarget(colWorld()).conf.c140])`), n1 = g("JSON.stringify(NAMES)");
    ok(r1.n === 5 && r1.diff === "1 college, 1 conference, 1 pro league name, 1 rivalry and 1 conference swap" && r1.later, `loading says what changed (${r1.diff})`);
    const r2 = g("namesLoad")(list);
    ok(c1 === '["k10","k0"]' && g(`JSON.stringify([colTarget(colWorld()).conf.c3, colTarget(colWorld()).conf.c140])`) === c1 && g("JSON.stringify(NAMES)") === n1 && r2.diff === "" && !r2.later, "loading the same file again changes nothing, and leaves the conference move in place");
    // Your names as a file, into another career
    const file = g("namesFileText()"), B = fresh();
    ok(/^# College setup 2 /m.test(file) && file.split("\n").length === 7, "your names as a file: a heading, its setup, and one name to a line");
    B.g(START); await makeCoach(B.g, B.F, "Lee", "Moss", 50);
    ok(B.g("namesLoad")(file).n === 5 && B.g("JSON.stringify(NAMES)") === n1, "it loads into another career, the same");
    // World files from before 1.12 still give up their names, and a save is sent where it belongs
    const zip = async o => "FTW1Z." + Buffer.from(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()).toString("base64");
    const world = await zip({ fts: "world", v: 1, id: "wdd", name: "Shared", seed: 99, lay: 1, names: { s: { c0: { t: "Ohio State", m: "Buckeyes" } }, c: { k0: "Big Ten" }, b: {}, l: {}, r: {}, x: [] } });
    const src = await B.g("readNamesSource")(world);
    ok(src.lay === 1 && src.text === "school c0: Ohio State / Buckeyes\nconference k0: Big Ten", "a world file's names, and the setup they're for");
    B.g(`act("names")`); B.F.typed("nmimport", world); B.F.act("nmload"); await settle();
    ok(B.g("colWorld().schools.c17.town") === "Ohio State" && B.g("colWorld().confs[1].name") === "Big Ten" && B.g("nmImport") === "", "it loads, matched to this career's conferences");
    ok((await B.g("readNamesSource")(world.slice(0, 90))).err, "a damaged one says so");
    const code = await B.g("encodeSave")(B.g("currentSave()"));
    ok(/That's a save, not a names file/.test((await B.g("readNamesSource")(code)).err), "a save code is turned away, with where to open it");
    B.F.typed("nmimport", "Division I FBS — Power Four\nACC (17)\nBoston College Eagles\nConference USA (10)"); B.F.act("nmload"); await settle();
    ok(/^No names loaded\. This list doesn't have the game's team ids.*Download the template on this screen/.test(B.g("nmMsg")) && B.g("nmBad.length") === 0, "a plain list of teams is told once that it needs ids, with no line by line list");
    B.F.typed("nmimport", "PK\u0003\u0004\u0000\u0000junk"); B.F.act("nmload"); await settle();
    ok(/isn't a plain text file/.test(B.g("nmMsg")), "a Word document is told to be plain text");
    B.F.typed("nmimport", "school c1 Michigan"); B.F.act("nmload"); await settle();
    ok(/No names loaded\. 1 line couldn't be read/.test(B.g("nmMsg")) && /Line 1: it isn&#39;t in a form the game reads/.test(B.g("vNames()")), "a line with an id that still can't be read is listed");
    // A file opened while creating a coach
    B.F.act("newcareer"); B.F.act("newcareer");
    const as = t => ({ text: () => Promise.resolve(t) });
    B.g("openNewNames")(as("ACC (17)\nBoston College Eagles")); await settle();
    ok(/doesn't have the game's team ids.*Start a career, open Rename/.test(B.g("nmPickMsg")) && B.g("nmPickBad.length") === 0, "a plain list, while creating a coach, says the same");
    B.g("openNewNames")(as("school c0: Ohio State / Buckeyes / prestige 95\nschool d1s1: Milton / Eagles\nschool c9999: No U / Owls\nswap c3 c140")); await settle();
    const pg = B.g("vNewCoach()");
    ok(B.g("draftNm(APP.coachDraft)") === "got" && /The file you uploaded/.test(pg) && /3 names loaded for this career\. 1 line couldn&#39;t be read, listed below\./.test(pg) && /1 line the game couldn&#39;t read<\/summary><ul class="hlist"><li>Line 3: there&#39;s no school c9999\. It reads: school c9999: No U \/ Owls/.test(pg), "a file opened while creating a coach is the pick, and says how much it read, and why not the rest");
    B.F.act("lgnames", { v: "own" });
    ok(B.g("draftNm(APP.coachDraft)") === "own" && /The file you uploaded/.test(B.g("vNewCoach()")), "another pick keeps the file on the list");
    B.F.act("lgnames", { v: "file" });
    await makeCoach(B.g, B.F, "Al", "Fry", 30);
    ok(B.g("colWorld().schools.c0.town") === "Ohio State" && B.g("colWorld().schools.c0.trad") === 95 && B.g("hsWorld().schools.d1s1.town") === "Milton" && B.g("namesCount()") === 3, "and the career starts with it, prestige and all");
  }

  // ---- Starting over from an older career: its names move to the newer college setup ----
  {
    const { g, F } = fresh();
    g(`${START} newCareer("Pat", "Ruiz", "qb", "bal", "bal"); newSeason(101, 2026, 1, 1); pickSchool(SEASON.districts[SEASON.district - 1].ids[0]);
      namesLoad("school c0: Ohio State / Buckeyes\\nschool c18: Clemson / Tigers\\nschool c416: Nowhere U / Owls\\nconference k0: Big Ten");`);
    ok(g("colWorld().lay") === 1 && g("NAMES.lay") === 1 && /^# College setup 1 /m.test(g("namesFileText()")), "an older career's names are for the older setup, and its file says so");
    F.act("newcareer"); F.act("newcareer");
    const over = g("vNewCoach()");
    ok(/The names you have now<\/span><span class="sr-only">\. <\/span><span class="ds">3 names\.</.test(over) && /<p>These names came from the older college setup: 1 college has no spot\.<\/p>/.test(over) && /1 college with no spot<\/summary><ul class="hlist"><li>Nowhere U<\/li>/.test(over), "starting over says what doesn't fit, by name");
    // A file for the older setup, opened on this screen: which colleges change conference, and to what
    const M = g("layMap(1, 2)"), move = [...M.moved], conf = id => g(`colBase(2).conf["${M.c[id]}"]`), m1 = move[0], m2 = move.find(id => conf(id) === "k65"), m3 = move.find(id => !conf(id));
    g("openNewNames")({ text: () => Promise.resolve(`# College setup 1 (keep this line)\nschool ${m1}: Elm State / Owls\nschool ${m2}: Oak College / Elks\nschool ${m3}: Fir Tech / Bees\nconference ${Object.keys(M.k).find(k => M.k[k] === conf(m1))}: Timber League`) }); await settle();
    const pg = g("vNewCoach()");
    ok(/4 names loaded for this career\. These names came from the older college setup: 3 colleges land in another conference\./.test(pg) && /<li>Elm State, now in the Timber League<\/li>/.test(pg) && /<li>Oak College, now in another Division III conference<\/li>/.test(pg) && /<li>Fir Tech, now independent<\/li>/.test(pg), "a file for the older setup lists each college that changes conference");
    F.act("lgnames", { v: "keep" });
    ok(!/Elm State/.test(g("vNewCoach()")) && /<li>Nowhere U<\/li>/.test(g("vNewCoach()")), "and going back to the names you have shows theirs again");
    await makeCoach(g, F, "Al", "Fry", 30);
    ok(g("colWorld().lay") === 2 && g("colWorld().schools.c17.town") === "Ohio State" && g("colWorld().schools.c0.town") === "Clemson" && g("colWorld().confs[1].name") === "Big Ten", "and the rest go to their conferences");
    // The backup is the old career, names and all, in its own setup
    F.act("saves"); F.act("undoload"); F.act("undoload");
    ok(g("CAREER.coach.last") === "Ruiz" && g("NAMES.lay") === 1 && g("NAMES.s.c0.t") === "Ohio State" && g("NAMES.s.c416.t") === "Nowhere U", "switching back to the backup brings its names back as they were");
  }

  // ---- Retirement in high school: the coaches page and the next coach ----
  {
    const { g, F } = fresh();
    g(START);
    await makeCoach(g, F, "Sam", "Hale", 60);
    g(`renameSchool("c0", "t", "Lakeshore State")`);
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
    ok(g("APP.screen") === "newcoach" && /The next coach/.test(g("vNewCoach()")) && !/Team names/.test(g("vNewCoach()")), "creating the next coach: the names stay, so there are none to pick");
    F.typed("first", "Jo"); F.typed("last", "Hale"); F.typed("dage", "28");
    F.act("makecoach");
    ok(g("APP.screen") === "pick" && !g("CAREER.wait") && g("CAREER.hall.length") === 1 && g("CAREER.seasons.length") === 0 && (g("CAREER.xp") || 0) === 0, "the next coach starts fresh, with the coaches page kept");
    ok(g("colWorld().schools.c0.town") === "Lakeshore State" && g("namesCount()") === 1, "and the names you've given");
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
    g(`APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); readOldWorlds(); readSlots(); CAREER = null; newCareer("Pat", "Reyes", "qb", "bal", "bal"); newSeason(78, 2026); CAREER.coach.born = 1970; pickSchool(SEASON.districts[SEASON.district - 1].ids[1]);`);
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
    ok(g("SEASON.year") === 2029 && g("mySchool().coach.last") === "Fry", "and the years keep going");
  }

  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
