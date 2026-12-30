// Friday to Sunday: the Careers and coaches screens, retirement on your coach's page, the screen after a
// coach retires (Milestone 9), and the names a new career starts with (Milestone 19). The logic is in
// legacy.js.
"use strict";

// The last message on these screens (not saved)
let lgMsg = "", lgBusy = false;
const lgBanner = () => (lgMsg ? `<p class="banner" id="lgmsg" tabindex="-1">${esc(lgMsg)}</p>` : "");
function lgSay(msg) { lgMsg = msg; lgBusy = false; focusNext = { id: "lgmsg" }; }
const ageText = a => (a != null ? `, ${a}` : "");

/* ---------- Careers ---------- */
// Five save slots, in order: play the career in one, delete it, or start a new one in an empty slot
const slotInfo = n => (n === APP.slot ? slotSummaryNow() : SLOTS[n]);
const namesWord = n => (n ? `${plural(n, "name")} of its own` : "The game's own names");
function careerCard(n) {
  const now = n === (APP.slot || 1), x = slotInfo(n);
  if (!x || x.empty) return now
    ? `<section class="panel"><h3>Career ${n}</h3><p>${APP.coachDraft ? "A new career, being set up." : "Empty."}</p><button class="btn" data-a="career">${APP.coachDraft ? "Finish creating your coach" : `Start career ${n}`}</button></section>`
    : `<section class="panel"><h3>Career ${n}</h3><p>Empty.</p><button class="btn ghost" data-a="lgnew" data-v="${n}">Start career ${n}</button></section>`;
  const who = x.coach ? `${x.coach}${ageText(x.age)}` : "A new coach", names = now ? namesCount() : slotNameCount(n);
  const where = x.wait ? "between coaches" : x.school ? `${x.school}${x.year ? `, ${x.year}` : ""}` : "looking for a job";
  const line = `${who}, ${where}. ${plural(x.seasons || 0, "season")}. ${namesWord(names)}.${!now && x.at ? ` Last played ${dateText(x.at)}.` : ""}`;
  return `<section class="panel"><h3>Career ${n}${now ? ", playing now" : ""}</h3><p>${esc(line)}</p>${now ? ""
    : `<div class="choices"><button class="btn" data-a="lgplay" data-v="${n}"${lgBusy ? " disabled" : ""}>Play career ${n}</button><button class="btn ghost" data-a="lgdel" data-v="${n}">${confirming === `lgdel${n}` ? `Tap again to delete career ${n}${names ? ` and its ${plural(names, "name")}` : ""}` : `Delete career ${n}`}</button></div>`}</section>`;
}
function vCareers() {
  const slots = [];
  for (let n = 1; n <= SLOT_COUNT; n++) slots.push(careerCard(n));
  return `
    <div class="masthead">
      <p class="eyebrow">Careers</p>
      <h2 data-focus tabindex="-1">Your careers</h2>
      <p class="muted">Keep up to five careers, each with its own teams, names and history. Switching puts the one you're playing away first, so nothing is lost.</p>
    </div>
    ${lgBanner()}
    ${slots.join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- What's new (Dec 2026) ---------- */
// Every App Store update's notes, newest first (js/changelog.js, made from appstore/listing.md)
function vChangelog() {
  return `
    <div class="masthead">
      <p class="eyebrow">Updates</p>
      <h2 data-focus tabindex="-1">What's new</h2>
      <p class="muted">What each App Store update added, newest first.</p>
    </div>
    ${CHANGELOG.map(versionPanel).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

// After an update, the game opens on what's new in it, once, then goes on to where you were. NEWS_KEY is
// the last version this device has shown (and APP.seenV, with the save, in case the device's storage was
// cleared). Somebody opening the game for the first time has nothing to catch up on.
const NEWS_KEY = "friday-to-sunday-seen";
const newerVer = (a, b) => { const x = String(a).split("."), y = String(b).split("."); for (let i = 0; i < 4; i++) { const d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; } return false; };
let newsFrom = null; // the version you had, while the screen is open ("" when it isn't known)
function seenNews() {
  newsFrom = null;
  if (APP) APP.seenV = CHANGELOG[0].v;
  try { localStorage.setItem(NEWS_KEY, CHANGELOG[0].v); } catch (e) { /* the save has it */ }
}
// Called as the game starts, with whether there was a save to come back to
function newsAtStart(hadSave) {
  let seen = "";
  try { seen = localStorage.getItem(NEWS_KEY) || ""; } catch (e) { /* the save has it */ }
  if (APP.seenV && (!seen || newerVer(APP.seenV, seen))) seen = APP.seenV;
  if (!hadSave || (seen && !newerVer(CHANGELOG[0].v, seen))) { seenNews(); return false; }
  newsFrom = seen;
  APP.newsBack = APP.screen; APP.screen = "whatsnew";
  return true;
}
// Every version since the one you had (just the newest, when that isn't known)
const unseenNews = () => newsFrom ? CHANGELOG.filter(r => newerVer(r.v, newsFrom)) : CHANGELOG.slice(0, 1);
const versionPanel = r => `<section class="panel"><h3>Version ${esc(r.v)}</h3>${r.intro ? `<p>${esc(r.intro)}</p>` : ""}${r.items.length ? `<ul class="hlist">${r.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</section>`;
// Where the game would have opened
const newsBack = () => SCREENS[APP.newsBack] || APP.newsBack === "game" ? APP.newsBack : "home";
function vWhatsNew() {
  return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday was updated</p>
      <h2 data-focus tabindex="-1">What's new in version ${esc(CHANGELOG[0].v)}</h2>
      <p class="muted">You'll see this once. It stays on the main menu, under What's new.</p>
    </div>
    <button class="btn ghost" data-a="newsdone">Skip to the game</button>
    ${unseenNews().map(versionPanel).join("")}
    <button class="btn" data-a="newsdone">Continue to the game</button>
    <button class="btn ghost" data-a="changelog">Earlier updates</button>`;
}

/* ---------- The coaches page ---------- */
const bgName = k => (BACKGROUNDS[k] ? BACKGROUNDS[k].name : "");
const titleText = t => `${t.year}, ${t.school}`;
// "1 to 14": a coach's first and last seasons
function hallLine(h) {
  const yrs = h.from ? (h.from === h.to ? `${h.from}` : `${h.from} to ${h.to}`) : "no seasons yet", n = h.seasons.length;
  const out = [`${bgName(h.bg) ? `${bgName(h.bg)}. ` : ""}${h.now ? "Coaching now" : "Retired"}${h.age != null ? `, ${h.now ? "age" : "at"} ${h.age}` : ""}.`];
  out.push(`${capFirst(yrs)}: ${plural(n, "season")}, ${h.w}-${h.l}${h.t ? `-${h.t}` : ""}.`);
  if (h.titles.length) out.push(`${plural(h.titles.length, "title")}: ${h.titles.map(titleText).join("; ")}.`);
  if ((h.honors || []).length) out.push(`${plural(h.honors.length, "award")}: ${h.honors.map(x => `${x[1]}, ${x[0]}`).join("; ")}.`);
  if (h.schools.length) out.push(`${h.schools.length === 1 ? "School" : "Schools"}: ${h.schools.join(", ")}.`);
  if (h.earned) out.push(`Career earnings ${moneyText(h.earned)}.`);
  return out.join(" ");
}
const hallName = h => `Coach ${h.first ? h.first + " " : ""}${h.last}`;
function vCoaches() {
  const all = allCoaches(), retired = (CAREER.hall || []).length;
  const card = h => `<section class="panel"><h3>${esc(hallName(h))}</h3><p>${esc(hallLine(h))}</p>
    ${h.seasons.length ? `<button class="btn ghost" data-a="lgrec" data-v="${h.now ? "now" : h.idx}">Season by season for ${esc(hallName(h))}</button>` : ""}</section>`;
  return `
    <div class="masthead">
      <p class="eyebrow">Coaches</p>
      <h2 data-focus tabindex="-1">Every coach so far</h2>
      <p class="muted">${retired ? `${plural(retired, "coach", "coaches")} retired so far. The one coaching now comes first, then the retired ones, latest first.` : "When your coach retires, from his page, he's listed here, and the next coach starts at a small high school, with every team where it stands."}</p>
    </div>
    ${all.map(card).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}
function vCoachRec() {
  const v = APP.hallView, h = v === "now" ? allCoaches().find(x => x.now) : (CAREER.hall || [])[+v];
  if (!h) return vCoaches();
  return `
    <div class="masthead">
      <p class="eyebrow">Coaches</p>
      <h2 data-focus tabindex="-1">${esc(hallName(h))}</h2>
      <p class="muted">${esc(hallLine(h))}</p>
    </div>
    <section class="panel"><h3>Season by season</h3>${seasonList(v, h.seasons)}${h.now ? "" : `<p>${shareBtn(`${v}|retire|0`, "Share this career")}</p>`}</section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Retiring ---------- */
// The panel on your coach's page
function retirePanel() {
  if (!CAREER || !SEASON || CAREER.wait) return "";
  const c = CAREER.coach;
  if (retiring()) return `<section class="panel"><h3>Retirement</h3>
    <p>${esc(`${coachFullName(c)} retires after the ${CAREER.retire} season. When that offseason is over, the next coach starts at a small high school, with every team where it stands.`)}</p>
    <div class="choices"><button class="btn ghost" data-a="lgunretire">Keep coaching instead</button><button class="btn ghost" data-a="coaches">Coaches page</button></div></section>`;
  return `<section class="panel"><h3>Retirement</h3>
    <p class="muted">Retire whenever you like. The season and the offseason finish first, then this coach goes on the coaches page, and the next coach starts at a small high school, with every team where it stands.</p>
    <div class="choices"><button class="btn ghost" data-a="lgretire">${confirming === "lgretire" ? `Tap again to retire after the ${SEASON.year} season` : "Retire at the end of this season"}</button><button class="btn ghost" data-a="coaches">Coaches page</button></div></section>`;
}
// After the year turns over with your coach retiring
function vRetired() {
  const h = (CAREER.hall || [])[CAREER.hall.length - 1];
  if (!h) return vHome();
  return `
    <div class="masthead">
      <p class="eyebrow">Retirement · ${SEASON.year}</p>
      <h2 data-focus tabindex="-1">${esc(hallName(h))} retires</h2>
      <p class="muted">${esc(hallLine(h))}</p>
      ${h.seasons.length ? shareBtn(`${CAREER.hall.length - 1}|retire|0`, "Share this career") : ""}
    </div>
    <section class="panel">
      <h3>The next coach</h3>
      <p>${esc(`The next coach starts at the bottom: a 1A school in District ${SEASON.district}, in ${SEASON.year}. Every school stays where it stands now.`)}</p>
      <div class="choices"><button class="btn" data-a="lgnext">Create the next coach</button><button class="btn ghost" data-a="coaches">Coaches page</button></div>
    </section>`;
}

/* ---------- Creating a coach: his age and his teams' names ---------- */
function ageField(id, k, val) {
  return `<div class="form"><label for="${id}">Age</label><input type="text" id="${id}" data-in="${k}" value="${esc(val == null ? "" : String(val))}" inputmode="numeric" maxlength="2" autocomplete="off"></div>`;
}
// The names a new career starts with (Milestone 19). The draft's pick, d.nm: "keep" (the names in play: this
// slot's last career had them, or a file loaded before a career), "own" (the game's), or "got", names read
// from another slot or a file, which the draft holds (d.names, d.from: { v, nm, n, moved, lost }, with the
// colleges that change conference or have no spot, in words). d.kept has those for "keep", and d.file is the last
// file opened, so it can be picked again.
const draftNm = d => (d.nm === "got" && d.names ? "got" : d.nm === "own" || !namesCount() ? "own" : "keep");
const movedText = x => (x && (x.moved.length || x.lost.length) ? ` These names came from the older college setup: ${andList([x.moved.length ? `${plural(x.moved.length, "college lands", "colleges land")} in another conference` : "", x.lost.length ? `${plural(x.lost.length, "college has", "colleges have")} no spot` : ""].filter(Boolean))}.` : "");
// "Lakeshore State, now in the Heartland Conference", or, for a conference with no name of its own in the list,
// "now in another FCS conference"
function movedNames(names, moved) {
  const L = colBase(NEW_LAYOUT);
  return moved.map(([, id]) => `${nameIn(names, id)}, now ${!L.conf[id] ? "independent" : names.c[L.conf[id]] ? `in the ${names.c[L.conf[id]].replace(/^the /i, "")}` : `in another ${TEMPLATE_LEVEL[L.cls[id]]} conference`}`);
}
// The last message, and the lines of the file just opened that couldn't be read (not saved)
let nmPickMsg = "", nmPickBad = [];
const nmPickClear = () => { nmPickMsg = ""; nmPickBad = []; };
function namePickPanel(d) {
  if (CAREER && CAREER.wait) return "";
  const pick = draftNm(d), from = (pick === "got" ? d.from : pick === "keep" ? d.kept : null) || { moved: [], lost: [] }, kept = namesCount(), setup = movedText(from);
  const btn = (v, on, nm, ds) => `<button class="play" data-a="lgnames" data-v="${esc(v)}" aria-pressed="${on}"><span class="nm">${esc(nm)}</span><span class="sr-only">. </span><span class="ds">${esc(ds)}</span></button>`;
  const src = nameSources().map(x => btn(x.v, from.v === x.v, `Names from ${x.nm}`, `${x.who ? `${x.who}. ` : "Saved before each career kept its own names. "}${plural(x.n, "name")}.`));
  return `<section class="panel">
      <h3>Team names</h3>
      <div class="plays one" role="group" aria-label="Team names">${kept ? btn("keep", pick === "keep", "The names you have now", `${plural(kept, "name")}.`) : ""}${btn("own", pick === "own", "The game's own names", "Made-up names for every school and team.")}${src.join("")}${d.file ? btn("file", from.v === "file", "The file you uploaded", `${plural(d.file.from.n, "name")}.`) : ""}</div>
      ${nmPickMsg ? `<p class="banner" id="lgnmsg" tabindex="-1">${esc(nmPickMsg)}</p>` : setup ? `<p>${esc(setup.trim())}</p>` : ""}
      ${nameFold(`${plural(nmPickBad.length, "line")} the game couldn't read`, nmPickBad.map(badLine))}${movedFolds(from.moved, from.lost)}
      <div class="form"><label for="newnames">Upload a names file</label><input type="file" id="newnames" accept="${NAMES_ACCEPT}"></div>
      <p class="muted">You can change names any time, from Rename schools and teams.</p>
    </section>`;
}
// Holds a names list for the new career, in the setup every new career has. moved and lost: from reading a
// file that was for the other one.
function draftNames(names, v, nm, moved, lost) {
  const d = APP.coachDraft, t = toLay(names, NEW_LAYOUT);
  if (!d) return;
  Object.assign(d, { nm: "got", names: t.names, from: { v, nm, n: namesCountOf(t.names), moved: movedNames(t.names, moved || t.moved), lost: lost || t.lost } });
  nmPickClear();
}
function pickSource(v) {
  const x = nameSources().find(y => y.v === v);
  if (!x || !APP.coachDraft) return;
  lgBusy = true;
  sourceNames(v).catch(() => null).then(names => {
    lgBusy = false;
    if (!APP.coachDraft || APP.screen !== "newcoach") return;
    if (!names) { nmPickClear(); nmPickMsg = "Those names couldn't be read."; focusNext = { id: "lgnmsg" }; render(); return; }
    draftNames(names, v, x.nm); save(); render();
    announce(`Names from ${x.nm}: ${plural(APP.coachDraft.from.n, "name")}.${movedText(APP.coachDraft.from)}`);
  });
}
// A names file opened on the new coach screen
function openNewNames(file) {
  if (!file || !file.text || APP.screen !== "newcoach") return;
  const say = (msg, bad) => { nmPickMsg = msg; nmPickBad = bad || []; focusNext = { id: "lgnmsg" }; save(); render(); };
  file.text().then(readNamesSource).then(r => {
    if (r.err) { say(r.err); return; }
    const x = readNamesText(r.text, newNames(), [], NEW_LAYOUT, r.lay);
    const why = !x.n && x.bad.length ? whyNoNames(r.text) : "";
    if (why) { say(why); return; }
    if (!x.n) { say(x.bad.length ? `No names loaded. ${plural(x.bad.length, "line")} couldn't be read.` : NO_NAMES, x.bad); return; }
    draftNames(x.names, "file", "your file", x.moved, x.lost);
    const d = APP.coachDraft;
    d.file = { names: d.names, from: d.from };
    say(`${plural(d.from.n, "name")} loaded for this career.${x.bad.length ? ` ${plural(x.bad.length, "line")} couldn't be read, listed below.` : ""}${movedText(d.from)}`, x.bad);
  }, () => say("That file couldn't be read."));
}
// Starting over in the same slot: the names stay, ready for the new career, in the setup every new career has
function keepNames() {
  const t = toLay(NAMES, NEW_LAYOUT);
  NAMES = t.names; storeNames(); nmPickClear();
  if (APP.coachDraft && (t.moved.length || t.lost.length)) APP.coachDraft.kept = { moved: movedNames(t.names, t.moved), lost: t.lost };
}
// What a new career starts with: the picked names, in the setup every new career has
function startNames(d) {
  const pick = draftNm(d);
  return pick === "got" ? toLay(d.names, NEW_LAYOUT).names : pick === "keep" ? toLay(namesNow(), NEW_LAYOUT).names : Object.assign(newNames(), { lay: NEW_LAYOUT });
}

/* ---------- Start anywhere (Milestone 10) ---------- */
// Your first job, anywhere: by level, then class and district, level and conference, or division
function vPickAny() {
  const P = APP.pa = APP.pa || { lv: "col" }, lv = ["hs", "col", "pro"].includes(P.lv) ? P.lv : "col", W = worldOfLvl(lv), c = CAREER && CAREER.coach;
  const card = id => {
    const s = W.schools[id], e = W.exp && W.exp[id], exp = e ? inWorld(W, () => `Expected: ${expectWords(e)}.`) : "";
    return `<section class="panel teamcard" style="--team:${s.color}">
      <p class="eyebrow">${esc(namePlace(W, s))}</p>
      <h3>${esc(schoolName(s))}</h3>
      <p class="muted">${esc(`${s.rating ? talentText(s.rating) : ""} ${capFirst(tradWord(s.trad))} (prestige ${Math.round(s.trad)}). ${exp}`)}</p>
      <button class="btn" data-a="takeany" data-v="${id}">Coach the ${esc(s.mascot)}</button>
    </section>`;
  };
  let body = "";
  if (!W) body = "<p>Those teams aren't here.</p>";
  else if (lv === "hs") {
    const cls = CLASSES.includes(P.cls) ? P.cls : "6A", d = P.d || 0;
    body = `${hiSeg("pacls", CLASSES.map(x => [x, x]), cls, "Class")}
      <div class="choices">${classDistricts(cls).map(x => `<button class="btn ghost" data-a="pad" data-v="${x.n}" aria-pressed="${d === x.n}">District ${x.n}</button>`).join("")}</div>
      ${d ? `<h3 id="pahead" tabindex="-1">${esc(`Class ${cls}, District ${d}`)}</h3>${classDistricts(cls)[d - 1].ids.map(card).join("")}` : ""}`;
  } else if (lv === "col") {
    const cl = COL_LEVELS[P.cl] ? P.cl : "P4", confs = W.confs.filter(x => x.cls === cl), cf = P.cf;
    const ids = cf === "ind" ? Object.keys(W.schools).filter(id => W.schools[id].cls === cl && !W.schools[id].conf) : cf ? (W.confs.find(x => x.id === cf) || { ids: [] }).ids : [];
    body = `${hiSeg("pacl", COL_ORDER.map(x => [x, x === "P4" ? "Power" : x === "G5" ? "FBS" : x]), cl, "College level")}
      <ul class="hlist">${confs.map(x => `<li><button class="rowbtn" data-a="pacf" data-v="${x.id}" aria-pressed="${cf === x.id}">${esc(x.name)}</button></li>`).join("")}${Object.keys(W.schools).some(id => W.schools[id].cls === cl && !W.schools[id].conf) ? `<li><button class="rowbtn" data-a="pacf" data-v="ind" aria-pressed="${cf === "ind"}">Independents</button></li>` : ""}</ul>
      ${cf ? `<h3 id="pahead" tabindex="-1">${esc(cf === "ind" ? "Independents" : (W.confs.find(x => x.id === cf) || { name: "" }).name)}</h3>${ids.map(card).join("")}` : ""}`;
  } else {
    const dv = W.confs.find(x => x.id === P.dv);
    body = `<ul class="hlist">${W.confs.map(x => `<li><button class="rowbtn" data-a="padv" data-v="${x.id}" aria-pressed="${dv === x}">${esc(x.name)}</button></li>`).join("")}</ul>
      ${dv ? `<h3 id="pahead" tabindex="-1">${esc(dv.name)}</h3>${dv.ids.map(card).join("")}` : ""}`;
  }
  return `
    <div class="masthead">
      <p class="eyebrow">${c && c.last ? `${esc(coachFullName(c))} · ` : ""}Start anywhere</p>
      <h2 data-focus tabindex="-1">Pick your first job</h2>
      <p class="muted">Any high school, college program or pro team. Your coach still starts at 40 in every rating, plus his background, and every school expects what it always does, so a big job is a hard start. A pro team's general manager runs the roster until a contract gives you control.</p>
    </div>
    ${hiSeg("palv", [["hs", "High school"], ["col", "College"], ["pro", "Pros"]], lv, "Level")}
    <section class="panel">${unlockPickNote(lv)}${body}</section>
    <button class="btn ghost" data-a="pickclimb">Back to the 1A schools</button>`;
}

/* ---------- The buttons ---------- */
function legacyAct(a, ds) {
  switch (a) {
    case "pickany": if (SEASON && SEASON.phase === "pick" && CAREER && !CAREER.wait) { APP.pa = APP.pa || { lv: "col" }; APP.screen = "pickany"; scrollTop(); } return true;
    case "pickclimb": if (SEASON && SEASON.phase === "pick") { APP.screen = "pick"; scrollTop(); } return true;
    case "palv": if (["hs", "col", "pro"].includes(ds.v)) { (APP.pa = APP.pa || {}).lv = ds.v; } return true;
    case "pacls": if (CLASSES.includes(ds.v)) { APP.pa.cls = ds.v; APP.pa.d = 0; } return true;
    case "pad": APP.pa.d = +ds.v || 0; focusNext = { id: "pahead" }; return true;
    case "pacl": if (COL_LEVELS[ds.v]) { APP.pa.cl = ds.v; APP.pa.cf = null; } return true;
    case "pacf": APP.pa.cf = ds.v; focusNext = { id: "pahead" }; return true;
    case "padv": APP.pa.dv = ds.v; focusNext = { id: "pahead" }; return true;
    case "takeany": if (startAt(ds.v)) { APP.pa = null; APP.screen = "season"; scrollTop(); } return true;
    case "newsdone": if (APP.screen === "whatsnew") { APP.screen = newsBack(); scrollTop(); } return true;
    case "changelog": if (APP.screen !== "changelog") APP.clBack = APP.screen === "whatsnew" ? newsBack() : APP.screen; APP.screen = "changelog"; scrollTop(); return true;
    case "careers": if (APP.screen !== "careers") APP.lgBack = APP.screen; readSlots(); APP.screen = "careers"; lgMsg = ""; scrollTop(); return true;
    case "coaches": if (!CAREER) return true; if (!["coaches", "coachrec"].includes(APP.screen)) APP.coachesBack = APP.screen; APP.screen = "coaches"; scrollTop(); return true;
    case "lgrec": if (CAREER) { APP.hallView = ds.v; APP.screen = "coachrec"; scrollTop(); } return true;
    case "lgplay": {
      const n = +ds.v;
      if (lgBusy || !n) return true;
      lgBusy = true;
      switchSlot(n, msg => {
        lgBusy = false;
        if (APP.screen === "home") { render(); announce(msg); } else { lgSay(msg); render(); }
      });
      return true;
    }
    case "lgnew": if (newInSlot(+ds.v)) { nmPickClear(); scrollTop(); } return true;
    case "lgdel": { const n = +ds.v; if (!confirmed(`lgdel${n}`)) return true; if (deleteSlot(n)) lgSay(`Deleted career ${n}.`); return true; }
    // The names a new career starts with
    case "lgnames": {
      const d = APP.coachDraft;
      if (!d || lgBusy) return true;
      if (ds.v === "keep" || ds.v === "own") {
        if (ds.v === "keep" && !namesCount()) return true;
        Object.assign(d, { nm: ds.v, names: null, from: null }); nmPickClear();
        announce(ds.v === "keep" ? `The names you have now: ${plural(namesCount(), "name")}.${movedText(d.kept)}` : "The game's own names.");
      } else if (ds.v === "file") { if (d.file) { Object.assign(d, { nm: "got", names: d.file.names, from: d.file.from }); nmPickClear(); announce(`The file you uploaded: ${plural(d.file.from.n, "name")}.${movedText(d.file.from)}`); } }
      else pickSource(ds.v);
      return true;
    }
    case "lgretire": if (!confirmed("lgretire")) return true; if (setRetire(true)) announce(`${coachFullName(CAREER.coach)} will retire after the ${SEASON.year} season.`); return true;
    case "lgunretire": if (setRetire(false)) announce(`${coachFullName(CAREER.coach)} keeps coaching.`); return true;
    case "lgnext": if (CAREER && CAREER.wait) { APP.coachDraft = newDraft(); draftErr = false; nmPickClear(); APP.screen = "newcoach"; scrollTop(); } return true;
  }
  return false;
}
// Typing: ages. Nothing redraws.
function legacyTyped(k, v) {
  if (k === "dage") { (APP.coachDraft = APP.coachDraft || newDraft()).age = String(v).replace(/[^0-9]/g, "").slice(0, 2); save(); return true; }
  if (k === "cage") { if (CAREER && setCoachAge(CAREER.coach, v)) save(); return true; }
  return false;
}
