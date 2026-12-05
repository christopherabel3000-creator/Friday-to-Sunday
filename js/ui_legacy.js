// Friday to Sunday: the Careers, Worlds and coaches screens, retirement on your coach's page, and the
// screen after a coach retires (Milestone 9). The logic is in legacy.js.
"use strict";

// The last message on these screens, a world code being loaded, and world codes made when the Worlds
// screen opens (so Copy can put one on the clipboard during the tap). None of it is saved.
let lgMsg = "", lgBusy = false, worldImport = "", worldCodes = {}, worldShown = null;
const lgBanner = () => (lgMsg ? `<p class="banner" id="lgmsg" tabindex="-1">${esc(lgMsg)}</p>` : "");
function lgSay(msg) { lgMsg = msg; lgBusy = false; focusNext = { id: "lgmsg" }; }
const ageText = a => (a != null ? `, ${a}` : "");

/* ---------- Careers ---------- */
function vCareers() {
  const slot = n => {
    const now = n === APP.slot, x = now ? slotSummaryNow() : SLOTS[n], empty = !x || x.empty;
    let body;
    if (empty && now) body = `<p>${APP.coachDraft ? "A new career, being set up." : "Empty."}</p>${APP.coachDraft ? `<button class="btn" data-a="career">Finish creating your coach</button>` : `<button class="btn" data-a="career">Start a career here</button>`}`;
    else if (empty) body = `<p>Empty.</p><button class="btn ghost" data-a="lgnew" data-v="${n}">Start a new career in slot ${n}</button>`;
    else {
      const who = x.coach ? `${x.coach}${ageText(x.age)}` : "A new coach";
      const where = x.wait ? "between coaches" : x.school ? `${x.school}${x.year ? `, ${x.year}` : ""}` : "looking for a job";
      const line = `${who}, ${where}. ${plural(x.seasons || 0, "season")}${x.wname || (x.world && worldById(x.world)) ? ` in ${x.wname || worldById(x.world).name}` : ""}.${!now && x.at ? ` Last played ${dateText(x.at)}.` : ""}`;
      body = `<p>${esc(line)}</p>${now ? `<p class="muted">You're playing this career.</p>`
        : `<div class="choices"><button class="btn" data-a="lgplay" data-v="${n}"${lgBusy ? " disabled" : ""}>Play career ${n}</button><button class="btn ghost" data-a="lgdel" data-v="${n}">${confirming === `lgdel${n}` ? `Tap again to delete career ${n}` : `Delete career ${n}`}</button></div>`}`;
    }
    return `<section class="panel"><h3>Career ${n}${now ? ", playing now" : ""}</h3>${body}</section>`;
  };
  const list = [];
  for (let n = 1; n <= SLOT_COUNT; n++) list.push(slot(n));
  return `
    <div class="masthead">
      <p class="eyebrow">Careers</p>
      <h2 data-focus tabindex="-1">Your careers</h2>
      <p class="muted">Keep up to ${SLOT_COUNT} careers. Switching puts the one you're playing away first, so nothing is lost.</p>
    </div>
    ${lgBanner()}
    ${list.join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Worlds ---------- */
function prepWorldCodes() {
  worldCodes = {};
  WORLDS.forEach(W => { encodeWorld(W).then(c => { worldCodes[W.id] = c; }, () => {}); });
}
function vWorlds() {
  const mine = curWorld();
  const card = W => {
    const used = careersIn(W.id), n = namesCountOf(W.names);
    const careers = used.length ? `${used.length === 1 ? "Career" : "Careers"} ${andList(used.map(String))}.` : "No careers in it.";
    return `<section class="panel"><h3>${esc(W.name)}${W === mine ? ", this career's world" : ""}</h3>
      <div class="form"><label for="wn-${W.id}">World name</label><input type="text" id="wn-${W.id}" data-in="wname|${W.id}" value="${esc(W.name)}" maxlength="${WORLD_NAME_LEN}" autocomplete="off" autocapitalize="words" spellcheck="false"></div>
      <p>${esc(`${plural(n, "name")} given. ${careers}`)}</p>
      <div class="choices"><button class="btn ghost" data-a="lgwfile" data-v="${W.id}">Download ${esc(W.name)}</button><button class="btn ghost" data-a="lgwcopy" data-v="${W.id}">Copy the code for ${esc(W.name)}</button>${used.length ? "" : `<button class="btn ghost" data-a="lgwdel" data-v="${W.id}">${confirming === `lgwdel${W.id}` ? `Tap again to delete ${esc(W.name)}` : `Delete ${esc(W.name)}`}</button>`}</div>
      ${worldShown && worldShown.id === W.id ? `<div class="form"><label for="wcode-${W.id}">World code for ${esc(W.name)}</label><textarea id="wcode-${W.id}" readonly>${esc(worldShown.code)}</textarea></div>` : ""}
    </section>`;
  };
  return `
    <div class="masthead">
      <p class="eyebrow">Worlds</p>
      <h2 data-focus tabindex="-1">Your worlds</h2>
      <p class="muted">A world is every high school, college and pro team, with the names you've given them. Every career in a world starts with the same schools, and renaming a school renames it for the whole world. Download a world to keep it or share it, and load one below.</p>
    </div>
    ${lgBanner()}
    ${WORLDS.length ? WORLDS.map(card).join("") : `<section class="panel"><p>No worlds yet. Starting a career makes one.</p></section>`}
    <section class="panel">
      <h3>Load a world</h3>
      <div class="form"><label for="wimport">Paste a world code</label><textarea id="wimport" data-in="wimport" spellcheck="false" autocomplete="off">${esc(worldImport)}</textarea></div>
      <button class="btn ghost" data-a="lgwload"${lgBusy ? " disabled" : ""}>Load this world code</button>
      <div class="form"><label for="worldfile">Or open a world file</label><input type="file" id="worldfile" accept=".txt,text/plain"></div>
    </section>
    <button class="btn ghost" data-a="back">Back</button>`;
}
function worldFileName(W) {
  const slug = W.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "world";
  return `friday-to-sunday-world-${slug}.txt`;
}
function downloadWorld(id) {
  const W = worldById(id);
  if (!W) return;
  encodeWorld(W).then(code => {
    try {
      const url = URL.createObjectURL(new Blob([code], { type: "text/plain" })), a = document.createElement("a");
      a.href = url; a.download = worldFileName(W);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      lgSay(`${W.name} should be downloading as a file. Open it on the Worlds screen on any device, or send it to another player. If nothing downloads, copy the code instead.`);
    } catch (e) { lgSay("This browser couldn't save a file. Copy the code instead."); }
    render();
  }, () => { lgSay("The world file couldn't be made."); render(); });
}
function copyWorld(id) {
  const W = worldById(id);
  if (!W) return;
  const put = code => {
    worldShown = { id, code };
    let p = null;
    try { if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) p = navigator.clipboard.writeText(code); } catch (e) { p = null; }
    const by = `The code for ${W.name} is in the box under it. Select all of its text and copy it.`;
    if (p && p.then) p.then(() => { lgSay(`The code for ${W.name} is copied. It's also in the box under it.`); render(); }, () => { lgSay(by); render(); });
    else lgSay(by);
  };
  if (worldCodes[id]) put(worldCodes[id]); else encodeWorld(W).then(c => { worldCodes[id] = c; put(c); render(); }, () => { lgSay("The world code couldn't be made."); render(); });
}
function loadWorldText(text) {
  lgBusy = true;
  decodeWorld(text).then(r => {
    if (r.err) lgSay(r.err);
    else { const t = takeWorld(r.world); worldImport = ""; prepWorldCodes(); lgSay(t.msg); save(); }
    render();
  }, () => { lgSay("That world couldn't be read."); render(); });
}
function openWorldFile(file) {
  if (!file || !file.text || APP.screen !== "worlds") return;
  file.text().then(loadWorldText, () => { lgSay("That file couldn't be read."); render(); });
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
  const W = curWorld(), all = allCoaches(), retired = (CAREER.hall || []).length;
  const card = h => `<section class="panel"><h3>${esc(hallName(h))}</h3><p>${esc(hallLine(h))}</p>
    ${h.seasons.length ? `<button class="btn ghost" data-a="lgrec" data-v="${h.now ? "now" : h.idx}">Season by season for ${esc(hallName(h))}</button>` : ""}</section>`;
  return `
    <div class="masthead">
      <p class="eyebrow">Coaches${W ? ` · ${esc(W.name)}` : ""}</p>
      <h2 data-focus tabindex="-1">Every coach in this world</h2>
      <p class="muted">${retired ? `${plural(retired, "coach", "coaches")} retired so far. The one coaching now comes first, then the retired ones, latest first.` : "When your coach retires, from his page, he's listed here, and the next coach starts at a small high school in this world."}</p>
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
    <section class="panel"><h3>Season by season</h3><ul class="hlist">${h.seasons.map((x, i) => `<li>${esc(careerLine(x, i))}</li>`).join("")}</ul></section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Retiring ---------- */
// The panel on your coach's page
function retirePanel() {
  if (!CAREER || !SEASON || CAREER.wait) return "";
  const c = CAREER.coach;
  if (retiring()) return `<section class="panel"><h3>Retirement</h3>
    <p>${esc(`${coachFullName(c)} retires after the ${CAREER.retire} season. When that offseason is over, the next coach starts at a small high school in this world.`)}</p>
    <div class="choices"><button class="btn ghost" data-a="lgunretire">Keep coaching instead</button><button class="btn ghost" data-a="coaches">Coaches page</button></div></section>`;
  return `<section class="panel"><h3>Retirement</h3>
    <p class="muted">Retire whenever you like. The season and the offseason finish first, then the next coach starts at a small high school in this world, and this coach goes on the coaches page.</p>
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
    </div>
    <section class="panel">
      <h3>The next coach</h3>
      <p>${esc(`The next coach starts at the bottom: a 1A school in District ${SEASON.district}, in ${SEASON.year}. The world keeps going as it is, with every school where it stands now.`)}</p>
      <div class="choices"><button class="btn" data-a="lgnext">Create the next coach</button><button class="btn ghost" data-a="coaches">Coaches page</button></div>
    </section>`;
}

/* ---------- Creating a coach: his age and his world ---------- */
function ageField(id, k, val) {
  return `<div class="form"><label for="${id}">Age</label><input type="text" id="${id}" data-in="${k}" value="${esc(val == null ? "" : String(val))}" inputmode="numeric" maxlength="2" autocomplete="off"></div>`;
}
// The world a new career starts in: one of yours, or a brand-new one
function worldPickPanel(d) {
  if (CAREER && CAREER.wait) return "";
  if (!worldsRead) readWorlds();
  const pick = d.world && (d.world === "new" || worldById(d.world)) ? d.world : "new";
  const btn = (v, nm, ds) => `<button class="play" data-a="lgworldpick" data-v="${v}" aria-pressed="${pick === v}"><span class="nm">${esc(nm)}</span><span class="sr-only">. </span><span class="ds">${esc(ds)}</span></button>`;
  return `<section class="panel">
      <h3>World</h3>
      <div class="plays one" role="group" aria-label="World">${WORLDS.map(W => btn(W.id, W.name, `The same schools as every career in it, with ${plural(namesCountOf(W.names), "name")} you've given.`)).join("")}${btn("new", "A brand-new world", "New schools everywhere, with the game's made-up names. It's saved as a world of its own.")}</div>
    </section>`;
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
  if (!W) body = "<p>That world isn't here.</p>";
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
    <section class="panel">${body}</section>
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
    case "careers": if (!["careers", "worlds"].includes(APP.screen)) APP.lgBack = APP.screen; readSlots(); APP.screen = "careers"; lgMsg = ""; scrollTop(); return true;
    case "worlds": if (!["careers", "worlds"].includes(APP.screen)) APP.lgBack = APP.screen; if (!worldsRead) readWorlds(); APP.screen = "worlds"; lgMsg = ""; worldShown = null; prepWorldCodes(); scrollTop(); return true;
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
    case "lgnew": if (newInSlot(+ds.v)) scrollTop(); return true;
    case "lgdel": { const n = +ds.v; if (!confirmed(`lgdel${n}`)) return true; if (deleteSlot(n)) lgSay(`Deleted career ${n}.`); return true; }
    case "lgworldpick": {
      const d = APP.coachDraft;
      if (!d || (ds.v !== "new" && !worldById(ds.v))) return true;
      d.world = ds.v;
      announce(ds.v === "new" ? "A brand-new world." : `${worldById(ds.v).name}.`);
      return true;
    }
    case "lgwfile": downloadWorld(ds.v); return true;
    case "lgwcopy": copyWorld(ds.v); return true;
    case "lgwdel": { if (!confirmed(`lgwdel${ds.v}`)) return true; const W = worldById(ds.v); if (W && deleteWorld(ds.v)) lgSay(`Deleted ${W.name}.`); return true; }
    case "lgwload": if (!worldImport.trim()) lgSay("Paste a world code into the Paste a world code box first."); else if (!lgBusy) loadWorldText(worldImport); return true;
    case "lgretire": if (!confirmed("lgretire")) return true; if (setRetire(true)) announce(`${coachFullName(CAREER.coach)} will retire after the ${SEASON.year} season.`); return true;
    case "lgunretire": if (setRetire(false)) announce(`${coachFullName(CAREER.coach)} keeps coaching.`); return true;
    case "lgnext": if (CAREER && CAREER.wait) { APP.coachDraft = newDraft(); draftErr = false; APP.screen = "newcoach"; scrollTop(); } return true;
  }
  return false;
}
// Typing: a world's name, a world code, and ages. Nothing redraws.
function legacyTyped(k, v) {
  if (k.startsWith("wname|")) { if (renameWorld(k.slice(6), v)) save(); return true; }
  if (k === "wimport") { worldImport = String(v); return true; }
  if (k === "dage") { (APP.coachDraft = APP.coachDraft || newDraft()).age = String(v).replace(/[^0-9]/g, "").slice(0, 2); save(); return true; }
  if (k === "cage") { if (CAREER && setCoachAge(CAREER.coach, v)) save(); return true; }
  return false;
}
