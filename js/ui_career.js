// Friday to Sunday: the career screens. Creating your coach, your coach's page, the season summary,
// and saves: cloud saves and save codes.
"use strict";

/* ---------- Creating your coach ---------- */
// APP.coachDraft holds the coach being created: { first, last, bg, off, def }
// (age and world: Milestone 9; world is "new" or one of your worlds)
// (start: "climb", a 1A school as always, or "any", any job: Milestone 10)
const newDraft = () => ({ first: "", last: "", bg: "qb", off: "bal", def: "bal", age: String(AGE_START), world: "new", start: "climb" });
let draftErr = false;
// "Offense 52, Defense 40, ..."
const ratingsLine = c => COACH_RATINGS.map(([k, nm]) => `${nm} ${c[k]}`).join(", ");
// The ratings a background raises: "Offense 52 and Game management 46"
const raisedLine = c => andList(COACH_RATINGS.filter(([k]) => c[k] > COACH_START).map(([k, nm]) => `${nm} ${c[k]}`));
// What a background brings beyond its ratings
function bgPerks(c) {
  const out = [], g = c.grow || {};
  if (g.qb) out.push("Your quarterbacks grow faster in practice.");
  if (g.ol || g.front) out.push("Your offensive and defensive linemen grow faster in practice.");
  if (g.kick) out.push("Your kickers and punters grow faster in practice.");
  if (c.spec === "run") out.push("Your teams run the ball, and stop the run, a little better.");
  return out;
}
function nameField(id, k, label, val, extra) {
  return `<div class="form"><label for="${id}">${label}</label><input type="text" id="${id}" data-in="${k}" value="${esc(val || "")}" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false"${extra || ""}></div>`;
}
function vNewCoach() {
  const d = APP.coachDraft || (APP.coachDraft = newDraft()), c = makeCoach(d.first, d.last, d.bg, d.off, d.def);
  // After a try without a name: the empty boxes say what's missing, until they're filled in
  const bad = k => draftErr && !cleanName(d[k]) ? ` aria-invalid="true" aria-describedby="cnameerr"` : "";
  const missing = draftErr && (!cleanName(d.first) || !cleanName(d.last));
  const bgBtn = id => `<button class="play" data-a="cbg" data-v="${id}" aria-pressed="${d.bg === id}"><span class="nm">${BACKGROUNDS[id].name}</span><span class="sr-only">. </span><span class="ds">${BACKGROUNDS[id].desc}</span></button>`;
  const perks = bgPerks(c), next = !!(CAREER && CAREER.wait), last = next && CAREER.hall && CAREER.hall[CAREER.hall.length - 1];
  const W = next ? curWorld() : null;
  return `
    <div class="masthead">
      <p class="eyebrow">${next ? `The next coach${W ? ` · ${esc(W.name)}` : ""}` : "New career"}</p>
      <h2 data-focus tabindex="-1">${next ? "The next coach" : "Your coach"}</h2>
      <p class="muted">${next && last ? `${esc(hallName(last))} has retired. ` : ""}You're a first-time head coach${next ? ` in ${SEASON.year}` : ""}. Every new head coach starts at 40 in each rating, plus what the background brings.</p>
    </div>
    <section class="panel">
      <h3>Name</h3>
      ${nameField("cfirst", "first", "First name", d.first, `${bad("first")} enterkeyhint="next" data-next="clast"`)}
      ${nameField("clast", "last", "Last name", d.last, `${bad("last")} enterkeyhint="done" data-enter="makecoach"`)}
      ${missing ? `<p class="err" id="cnameerr">Your coach needs a first and last name.</p>` : ""}
      ${ageField("cage-new", "dage", d.age)}
      <p class="muted">${AGE_MIN} to ${AGE_MAX}. He gets a year older every season.</p>
    </section>
    ${worldPickPanel(d)}
    ${startPickPanel(d)}
    <section class="panel" style="--team:var(--ink)">
      <h3>Background</h3>
      <div class="plays one" role="group" aria-label="Background">${BACKGROUND_IDS.map(bgBtn).join("")}</div>
      <p>Starting ratings: ${esc(ratingsLine(c))}.${perks.length ? ` ${esc(perks.join(" "))}` : ""}</p>
    </section>
    <section class="panel">
      <h3>Your schemes</h3>
      ${styleSegs(d.off, d.def)}
      <p class="muted styledesc">Each scheme has plays of its own, which your team learns with install time in practice. Its strengths grow as they're learned, and its weak spots count from the first day. A school whose last coach ran your schemes already knows them; anywhere else they start new. You can change schemes later, but the old scheme's plays are shelved at half.</p>
    </section>
    <button class="btn" data-a="makecoach">Find a job</button>`;
}
// Where to start: the full climb from a 1A school, or anywhere (Milestone 10)
function startPickPanel(d) {
  const pick = d.start === "any" ? "any" : "climb";
  const btn = (v, nm, ds) => `<button class="play" data-a="cstart" data-v="${v}" aria-pressed="${pick === v}"><span class="nm">${esc(nm)}</span><span class="sr-only">. </span><span class="ds">${esc(ds)}</span></button>`;
  return `<section class="panel">
      <h3>Where to start</h3>
      <div class="plays one" role="group" aria-label="Where to start">${btn("climb", "The full climb", "A small 1A high school, and every step from there to college and the pros.")}${btn("any", "Anywhere", "Any high school, college program or pro team. Your ratings start the same, so a big job is a hard start.")}</div>
    </section>`;
}
// Creates your coach and starts a season: on to picking a school (anywhere, if that's where he starts)
function makeCoachNow() {
  const d = APP.coachDraft || newDraft(), first = cleanName(d.first), last = cleanName(d.last);
  if (!first || !last) { draftErr = true; focusNext = { id: first ? "clast" : "cfirst" }; return false; }
  draftErr = false;
  APP.pickAny = d.start === "any";
  const age = cleanAge(d.age === "" || d.age == null ? AGE_START : d.age);
  if (S && S.season) S = null;
  // The next coach after a retirement: the same world, at the pick it's waiting at (legacy.js)
  if (CAREER && CAREER.wait && SEASON && SEASON.phase === "pick") {
    makeSuccessor(first, last, d.bg, d.off, d.def, age);
    APP.coachDraft = null;
    return true;
  }
  newCareer(first, last, d.bg, d.off, d.def);
  // The world: one of yours, or a brand-new one saved as a world of its own. Its names are the ones in
  // play, and the career starts in a district picked at random.
  if (!worldsRead) readWorlds();
  const W = (d.world && d.world !== "new" && worldById(d.world)) || addWorld({ name: nextWorldName(), seed: newSeed(), names: {} });
  CAREER.world = W.id;
  NAMES = normNames(W.names);
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(NAMES)); } catch (e) { /* best-effort */ }
  APP.coachDraft = null;
  newSeason(W.seed, null, 1 + Math.floor(Math.random() * DISTRICTS));
  nameAll();
  CAREER.coach.born = SEASON.year - age;
  return true;
}

/* ---------- Your coach ---------- */
function vCoach() {
  const c = CAREER.coach, bg = BACKGROUNDS[c.bg], me = SEASON && SEASON.myId ? mySchool() : null, perks = bgPerks(c), xp = CAREER.xp || 0;
  const schemes = OFF_STYLES[c.off_style] && DEF_STYLES[c.def_style] ? `${OFF_STYLES[c.off_style].name} offense, ${DEF_STYLES[c.def_style].name} defense.` : "";
  // Each rating with its button: raising it a point costs the rating minus 20 in XP
  const rate = ([k, nm]) => `<li class="xprow"><span><b>${nm} ${c[k]}.</b> ${esc(RATING_EFFECTS[k])}</span>
      ${c[k] < RATING_MAX ? `<button class="btn ghost slim" data-a="xprate" data-v="${k}">Raise ${nm} to ${c[k] + 1}: ${rateCost(c[k])} XP</button>` : ""}</li>`;
  // Each perk: learn it, or (once learned) hear what it does
  const perk = k => `<li class="xprow"><span><b>${PERKS[k].name}.</b> ${esc(PERKS[k].desc)}</span>
      <button class="btn ghost slim" data-a="perk" data-v="${k}"${coachHas(c, k) ? ' aria-pressed="true"' : ""}>${coachHas(c, k) ? `${PERKS[k].name}: learned` : `Learn ${PERKS[k].name}: ${PERKS[k].cost} XP`}</button></li>`;
  return `
    <div class="masthead"${me ? ` style="--team:${me.color}"` : ""}>
      <p class="eyebrow">Your coach${me ? ` · ${esc(nameOf(me.id))}` : ""}</p>
      <h2 data-focus tabindex="-1">${esc(coachFullName(c))}</h2>
      <p class="muted">${coachAge(c) != null ? `Age ${coachAge(c)}. ` : ""}${bg ? `${esc(bg.name)}. ` : ""}${esc(schemes)}</p>
    </div>
    ${xpSpendPanel()}
    ${jobPanel()}
    ${repPanel()}
    <section class="panel">
      <h3>Ratings</h3>
      <ul class="hlist xplist">${COACH_RATINGS.map(rate).join("")}</ul>
      ${perks.length ? `<p>${esc(perks.join(" "))}</p>` : ""}
      ${schemeYearsLine(c) ? `<p>${esc(schemeYearsLine(c))}</p>` : ""}
      <p class="muted">When you sim a game, your ratings also decide how well your coach calls the plays. Raising a rating a point costs the rating minus 20 in XP.</p>
    </section>
    ${godOn() ? godCoachPanel() : ""}
    <section class="panel">
      <h3>Perks</h3>
      <ul class="hlist xplist">${PERK_IDS.map(perk).join("")}</ul>
      <p class="muted">XP comes from wins, upsets, playoff runs and titles, the snaps your calls win when you call the plays, and your players getting better.</p>
    </section>
    <section class="panel">
      <h3>Name</h3>
      ${nameField("pfirst", "first", "First name", c.first)}
      ${nameField("plast", "last", "Last name", c.last)}
      ${ageField("cage-now", "cage", coachAge(c))}
      <p class="muted">Changes save as you type.</p>
    </section>
    ${(CAREER.honors || []).length ? `<section class="panel"><h3>Awards</h3><ul class="hlist">${CAREER.honors.slice().reverse().map(x => `<li>${esc(`${x[0]}: ${x[1]}`)}</li>`).join("")}</ul></section>` : ""}
    ${retirePanel()}
    ${CAREER.seasons.length ? `<section class="panel"><h3>Career by school</h3><ul class="hlist">${careerBySchool().map(st => `<li>${esc(stintLine(st))}</li>`).join("")}</ul>
      ${coordCareerLine() ? `<p>${esc(coordCareerLine())}</p>` : ""}
      ${CAREER.job ? `<p>${esc(`Your ${CAREER.job.yrs ? "salary" : "stipend"} this season: ${moneyText(CAREER.job.pay)}. Career earnings: ${moneyText(CAREER.earned || 0)}${CAREER.spent ? `, ${moneyText(myCash())} of it unspent` : ""}. ${SEASON && SEASON.lvl === "col" ? "In the offseason, your own money pays for clinics and consultants, for XP, and can go to the NIL collective, on the offseason screen." : SEASON && SEASON.lvl === "pro" ? "In the offseason, your own money pays for clinics and consultants, for XP, on the offseason screen." : "In the offseason, your own money pays for coaching clinics, on the program fund screen."}`)}</p>` : ""}
      <p>${esc(sentText())}</p></section>
    <section class="panel"><h3>Season by season</h3><ul class="hlist">${CAREER.seasons.map((x, i) => `<li>${esc(careerLine(x, i))}</li>`).join("")}</ul></section>` : ""}
    ${careerLinks()}
    <button class="btn ghost" data-a="back">Back</button>`;
}
// Typing in a text box: the coach's name, a save code or a cloud save code. Nothing redraws.
let importText = "", cloudKeyText = "";
function typed(k, v) {
  if (k === "first" || k === "last") {
    if (APP.screen === "newcoach") { (APP.coachDraft = APP.coachDraft || newDraft())[k] = String(v).slice(0, NAME_MAX); }
    else if (APP.screen === "coach" && CAREER) CAREER.coach[k] = cleanName(v);
    save();
  } else if (legacyTyped(k, v) || m10Typed(k, v) || godTypedText(k, v)) return;
  else if (k.startsWith("nm|")) nameTyped(k, v);
  else if (k === "nmsearch") nmSearch = String(v);
  else if (k === "nmimport") nmImport = String(v);
  else if (k === "importtext") importText = String(v);
  else if (k === "cloudkey") cloudKeyText = String(v);
}

/* ---------- Reputation and the season grade ---------- */
// Your reputation, and what your last season did to it
function repPanel() {
  const last = CAREER.seasons[CAREER.seasons.length - 1], r = myRep();
  const why = last && last.g != null ? ` Your ${last.year} season graded ${gradeWord(last.g)} (${signed(last.g)}): reputation ${last.drep >= 0 ? "up" : "down"} ${Math.abs(last.drep).toFixed(1)}.` : "";
  return `<section class="panel"><h3>Reputation</h3><p>${esc(repText(r) + why)}</p>
    <p class="muted">Reputation is how the state's schools see you, from 0 to 100. Each season it moves with how you did against what your school expected, and more at a bigger class.</p></section>`;
}
// The season's grade on the summary: against what was expected, and what it did to your reputation
function gradePanel() {
  const r = SEASON.results && SEASON.results[SEASON.myId], last = CAREER && CAREER.seasons.find(x => x.seed === SEASON.seed);
  if (!r || !last || last.g == null) return "";
  if (last.role) return coordGradePanel(last);
  return `<section class="panel"><h3>Season grade: ${esc(capFirst(gradeWord(last.g)))} (${signed(last.g)})</h3>
    <p>${esc(gradeWhy(r, expectOf(SEASON.myId)))}</p>
    <p>${esc(`${repText(last.rep)} That's ${last.drep >= 0 ? "up" : "down"} ${Math.abs(last.drep).toFixed(1)}.`)}</p></section>`;
}

/* ---------- Your coach's page: XP to spend and your job ---------- */
// "XP to spend: 140", at the top of your coach's page, with the cheapest thing it buys
function xpSpendPanel() {
  const c = CAREER.coach, xp = CAREER.xp || 0;
  const costs = COACH_RATINGS.filter(([k]) => c[k] < RATING_MAX).map(([k]) => rateCost(c[k])).concat(PERK_IDS.filter(k => !coachHas(c, k)).map(k => PERKS[k].cost));
  const low = costs.length ? Math.min(...costs) : 0;
  const note = !costs.length ? "Every rating is maxed and every perk learned." : xp >= low ? "Spend it on ratings and perks below." : `The cheapest rating or perk costs ${low} XP.`;
  return `<section class="panel"><h3>XP to spend: ${xp}</h3><p>${esc(`${note}${CAREER.xpAll ? ` ${CAREER.xpAll} XP earned in your career.` : ""}`)}</p></section>`;
}
// Your job: where you coach, what the athletic director (or owner) expects this season, where your
// job stands, and your contract or stipend
function jobPanel() {
  const J = CAREER.job;
  if (!J || !SEASON) return "";
  if (coordRole()) return coordJobPanel();
  const boss = bossWord(), here = SEASON.myId === J.id && !movedSchools();
  if (!here) return `<section class="panel"><h3>Your job: ${esc(jobName(J.id))}</h3><p>${esc(`Your new job starts at the preseason. ${J.yrs ? capFirst(contractText(J)) + "." : ""}`)}</p></section>`;
  const done = ["over", "offseason"].includes(SEASON.phase), e = expectOf(J.id);
  const exp = e ? `The ${boss}'s expectation ${done ? "for this past season was" : "this season:"} ${expectWords(e)} (${plural(Math.round(e.w * 10) / 10, "win")}).` : "";
  const sec = J.ten === 0 ? `Your first season here. A new coach gets two full seasons before the ${boss} can let him go.`
    : J.ten === 1 ? `${secWord(J.sec)} After one season here, you get one more full season before the ${boss} can let you go.`
    : `${secWord(J.sec)} ${plural(J.ten, "season")} here, with ${patienceWord(patienceOf(jobSchool(J.id)))}.`;
  const pay = J.yrs ? `${capFirst(contractText(J))}.` : J.pay ? `Your stipend: ${moneyText(J.pay)} a season.` : "";
  return `<section class="panel"><h3>Your job: ${esc(jobName(J.id))}</h3><p>${esc(exp)}</p><p>${esc(sec)}</p>${pay ? `<p>${esc(pay)}</p>` : ""}</section>`;
}

/* ---------- XP ---------- */
// "XP this season: 285" with each reason: "100 for wins"
function xpPanel(entries, title) {
  const list = xpBreakdown(entries), tot = list.reduce((t, [, n]) => t + n, 0);
  if (!tot) return "";
  return `<section class="panel"><h3>${title}: ${tot}</h3><ul class="hlist">${list.map(([k, n]) => `<li>${n} for ${esc(xpWhy(k))}</li>`).join("")}</ul></section>`;
}
// The week's XP in a line: "XP: 10 for a win, 6 for snaps your calls won."
function xpLine(n) {
  const list = xpBreakdown((SEASON.xp || []).filter(e => e.w === n));
  return list.length ? `XP: ${list.map(([k, v]) => `${v} for ${xpWhy(k)}`).join(", ")}.` : "";
}

/* ---------- The season summary ---------- */
// 1,084
const numText = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// What the offseason holds, at each level
function whatsNextText() {
  if (inPros()) return "The offseason: the owner's review, coaching changes around the league and the job market, then re-signing your players, free agency, the draft and trades, before camp opens. Or start over with a new coach.";
  if (SEASON.lvl === "col") return "The offseason: the athletic director's review, coaching changes and the job market, then the transfer portal and spring practice. Your seniors move on, some of your best juniors and seniors may leave for the pros, and your recruiting class arrives before fall camp. Or start over with a new coach.";
  return "The offseason: the athletic director's review, coaching changes around the state and the job market, then your seniors graduate, the rest of the team gets a summer older, and a new class of freshmen comes out. Or start over with a new coach.";
}
function vSummary() {
  const me = SEASON.myId, s = mySchool(), x = seasonSummary(), c = s.coach, n = Math.max(1, x.games.length);
  const list = arr => `<ul class="hlist">${arr.map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
  const score = g => `${Math.max(g.us, g.them)}-${Math.min(g.us, g.them)}${otText(g.gm)}`;
  const oppRec = id => recText(fullRecord(id));
  const memorable = [];
  if (x.best) memorable.push(`Best win: the ${nameOf(x.best.opp)} (${oppRec(x.best.opp)}), ${score(x.best)} in ${weekName(x.best.n).replace(/^Week/, "week")}.`);
  if (x.big && x.big !== x.best) memorable.push(`Biggest win: the ${nameOf(x.big.opp)}, ${score(x.big)} in ${weekName(x.big.n).replace(/^Week/, "week")}.`);
  if (x.close) memorable.push(`Closest loss: the ${nameOf(x.close.opp)}, ${score(x.close)} in ${weekName(x.close.n).replace(/^Week/, "week")}.`);
  const L = x.leaders, ld = [], v = (st, k) => st[k] || 0, yds = (st, k) => numText(v(st, k));
  if (L.pass) ld.push(`Passing: ${fullName(L.pass[0])}, ${v(L.pass[1], "pc")} of ${v(L.pass[1], "pa")} for ${yds(L.pass[1], "py")} yards, ${plural(v(L.pass[1], "ptd"), "touchdown")} and ${plural(v(L.pass[1], "pi"), "interception")}.`);
  if (L.rush) ld.push(`Rushing: ${fullName(L.rush[0])}, ${yds(L.rush[1], "ry")} yards on ${plural(v(L.rush[1], "ru"), "carry", "carries")}, ${plural(v(L.rush[1], "rtd"), "touchdown")}.`);
  if (L.rec) ld.push(`Receiving: ${fullName(L.rec[0])}, ${plural(v(L.rec[1], "rec"), "catch", "catches")} for ${yds(L.rec[1], "rcy")} yards, ${plural(v(L.rec[1], "rctd"), "touchdown")}.`);
  if (L.tk) ld.push(`Tackles: ${fullName(L.tk[0])}, ${v(L.tk[1], "tk")}.`);
  if (L.sck) ld.push(`Sacks: ${fullName(L.sck[0])}, ${v(L.sck[1], "sck")}.`);
  if (L.int) ld.push(`Interceptions: ${fullName(L.int[0])}, ${v(L.int[1], "int")}.`);
  const better = x.improved.map(y => `${fullName(y.p)}, ${yearName(y.p)} ${posName(y.p.pos)}: ${y.from} to ${y.to}.`);
  const col = worldy(), grp = inPros() ? "the division" : "the conference", unit = col ? (s.conf ? `the ${confName(me)}` : "your schedule") : `District ${SEASON.district}`, ow = k => k < 8 ? ordWord(k) : `${k + 1}th`;
  const record = [`${recText(x.all)} overall, ${x.reg.dw}-${x.reg.dl}${x.reg.dt ? `-${x.reg.dt}` : ""} in ${col ? grp : "district"}.`];
  // Where you finished, against where your starters ranked before the season
  if (x.place && (!col || s.conf)) record.push(`Finished ${ow(x.place - 1)} in ${unit}${x.expect ? `, with ${x.expect === 1 ? "the best" : `the ${ow(x.expect - 1)}-best`} starters in ${col ? grp : "the district"} before the season` : ""}.`);
  record.push(`${x.finish}.`, `Scored ${numText(x.pf)} points and allowed ${numText(x.pa)}, about ${Math.round(x.pf / n)} to ${Math.round(x.pa / n)} a game.`);
  return `
    <div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">Season summary · ${esc(col ? `${levelName(s.cls)}, ${confName(me)}` : `Class ${SEASON.cls}, District ${SEASON.district}`)}</p>
      <h2 data-focus tabindex="-1">${esc(nameOf(me))}</h2>
      <p class="muted">${esc(`${recText(x.all)}. ${x.finish}.`)}</p>
    </div>
    ${x.champ ? `<section class="panel teamcard" style="--team:${s.color}"><p class="eyebrow">${inPros() ? `${PRO_BOWL} champions` : col ? `${DIVS[divOf(s)].name} national champions` : `Class ${SEASON.cls} state champions`}</p><h3>You won it all</h3></section>` : ""}
    <section class="panel"><h3>The record</h3>${list(record)}</section>
    ${gradePanel()}
    ${memorable.length ? `<section class="panel"><h3>Games to remember</h3>${list(memorable)}</section>` : ""}
    ${ld.length ? `<section class="panel"><h3>Leaders</h3>${list(ld)}</section>` : ""}
    <section class="panel"><h3>Most improved</h3>${better.length ? list(better) : `<p>Nobody's overall rating went up this season.</p>`}</section>
    ${xpPanel(SEASON.xp, `XP this season`)}
    <section class="panel"><h3>Your coach</h3><p>${esc(coachFullName(c))}${BACKGROUNDS[c.bg] ? `, ${esc(BACKGROUNDS[c.bg].name.toLowerCase())}` : ""}. ${esc(ratingsLine(c))}. ${CAREER ? `${CAREER.xp || 0} XP to spend.` : ""}</p>
      ${CAREER && CAREER.seasons.length > 1 ? list(CAREER.seasons.map(careerLine)) : ""}
      <button class="btn ghost" data-a="coach">Your coach</button></section>
    <section class="panel">
      <h3>What's next</h3>
      <p class="muted">${esc(whatsNextText())}</p>
      <button class="btn" data-a="${SEASON.phase === "offseason" ? "season" : "offseason"}">${SEASON.phase === "offseason" ? "Back to the offseason" : "On to the offseason"}</button>
      <button class="btn ghost" data-a="newcareer">${confirming === "newcareer" ? "Tap again to start over" : "Start a new career"}</button>
    </section>
    ${SEASON.phase === "over" ? `<button class="btn ghost" data-a="back">Back to the season</button>` : ""}`;
}

/* ---------- Saves ---------- */
// What the saves screen is doing: its last message, a save waiting to be loaded, a cloud save that
// changed elsewhere, and the save code (made in the background when the screen opens, so Copy can
// put it on the clipboard right away). None of it is saved.
let saveMsg = "", pendingLoad = null, cloudConflict = false, savesBusy = false, codeCache = null, exportText = "";
function openSaves() {
  saveMsg = ""; pendingLoad = null; cloudConflict = false; exportText = ""; importText = "";
  prepCode();
  checkStorage();
  APP.screen = "saves";
}
function prepCode() {
  codeCache = null;
  const p = encodeSave(portableSave());
  p.then(c => { codeCache = c; }, () => {});
  return p;
}
// A message from the saves screen: read out where you are
function setSaveMsg(msg) { saveMsg = msg; focusNext = { id: "savemsg" }; }
function showSaveMsg(msg) {
  saveMsg = msg; savesBusy = false;
  save();
  if (APP.screen === "saves") { focusNext = { id: "savemsg" }; render(); } else { render(); announce(msg); }
}
function vSaves() {
  const C = APP.cloud, dis = savesBusy ? " disabled" : "", back = readBackup();
  // A save waiting to be loaded: what it holds, and what it replaces (read out first, in place of a message)
  const P = pendingLoad ? `<section class="panel">
      <p id="savemsg" tabindex="-1">${esc(`${pendingLoad.what}: ${saveSummary(pendingLoad.save)}. Loading it replaces the game on this device, ${saveSummary(currentSave())}. The game on this device is kept as a backup you can switch back to.`)}</p>
      <div class="choices"><button class="btn" data-a="loadyes">Load it</button><button class="btn ghost" data-a="loadno">Keep my game</button></div>
    </section>` : "";
  const conflict = cloudConflict ? `<section class="panel">
      <div class="choices"><button class="btn" data-a="cloudforce"${dis}>Replace the cloud save</button><button class="btn ghost" data-a="cloudpull"${dis}>Load the cloud save</button></div>
    </section>` : "";
  const keep = storeKept === false ? `<section class="panel"><h3>Storage</h3><p class="muted">Some browsers clear a site's storage after a while without visits. You can ask yours to keep the game's.</p><button class="btn ghost" data-a="persist">Ask to keep the game's storage</button></section>` : "";
  return `
    <div class="masthead">
      <p class="eyebrow">Saves</p>
      <h2 data-focus tabindex="-1">Cloud saves and save codes</h2>
      <p class="muted">The game saves on this device as you play. To play on another device, or to keep a backup, save to the cloud or keep a save code.</p>
    </div>
    ${saveMsg && !pendingLoad ? `<p class="banner" id="savemsg" tabindex="-1">${esc(saveMsg)}</p>` : ""}
    ${P}${conflict}
    <section class="panel">
      <h3>Cloud save</h3>
      ${C && C.key ? `<p>Your cloud save code is <b>${keyText(C.key)}</b>. Last saved or loaded on this device ${esc(dateText(C.at))}.</p>`
        : `<p class="muted">Save to the cloud to get a 12-character cloud save code. Enter it on another device to load your game there. Anyone with the code can load or replace the save, so keep it like a password.</p>`}
      <button class="btn" data-a="cloudsave"${dis}>${C && C.key ? "Save to the cloud now" : "Save to the cloud"}</button>
      <div class="form"><label for="cloudkey">Load a cloud save code</label><input type="text" id="cloudkey" class="codein" data-in="cloudkey" data-enter="cloudfind" value="${esc(cloudKeyText)}" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></div>
      <button class="btn ghost" data-a="cloudfind"${dis}>Find the cloud save</button>
      ${C && C.key ? `<button class="btn ghost" data-a="clouddelete"${dis}>${confirming === "clouddelete" ? "Tap again to delete the cloud save" : "Delete the cloud save"}</button>` : ""}
      <p class="muted">What a cloud save sends, and what stays on this device: <a href="privacy.html">privacy policy</a>. Help and contact: <a href="support.html">support</a>.</p>
    </section>
    <section class="panel">
      <h3>Save code</h3>
      <p class="muted">Your whole game as text. Keep it in Notes or an email, or as a file, and load it here on any device.</p>
      <div class="choices"><button class="btn ghost" data-a="copycode">Copy your save code</button><button class="btn ghost" data-a="savefile">Save it as a file</button></div>
      ${exportText ? `<div class="form"><label for="exportbox">Your save code</label><textarea id="exportbox" readonly>${esc(exportText)}</textarea></div>` : ""}
      <div class="form"><label for="importbox">Paste a save code</label><textarea id="importbox" data-in="importtext" spellcheck="false" autocomplete="off">${esc(importText)}</textarea></div>
      <button class="btn ghost" data-a="loadcode"${dis}>Load this save code</button>
      <div class="form"><label for="importfile">Or open a save file</label><input type="file" id="importfile" accept=".txt,text/plain"></div>
    </section>
    ${back ? `<section class="panel"><h3>Backup</h3><p class="muted">${esc(`The game you had before your last load or new career: ${saveSummary(back)}.`)}</p><button class="btn ghost" data-a="undoload">${confirming === "undoload" ? "Tap again to switch back" : "Switch back to it"}</button></section>` : ""}
    ${keep}`;
}
// Copy: the code was made when the screen opened, so the clipboard gets it during the tap (Safari
// insists). A tap before it's ready waits for it, and may have to ask for a manual copy.
const COPIED = "Your save code is copied. Paste it into Notes or an email to keep it safe. It's also in the Your save code box below.";
const COPY_BY_HAND = "Your save code is in the Your save code box below. Select all of its text and copy it, then keep it in Notes or an email.";
function copyCode() {
  const put = code => {
    exportText = code;
    let p = null;
    try { if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) p = navigator.clipboard.writeText(code); } catch (e) { p = null; }
    if (p && p.then) p.then(() => showSaveMsg(COPIED), () => showSaveMsg(COPY_BY_HAND)); else showSaveMsg(COPY_BY_HAND);
  };
  if (codeCache) put(codeCache); else prepCode().then(put, () => showSaveMsg("The save code couldn't be made."));
}
function saveFile() {
  const put = code => {
    try {
      const url = URL.createObjectURL(new Blob([code], { type: "text/plain" })), a = document.createElement("a"), d = new Date();
      a.href = url; a.download = `friday-to-sunday-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.txt`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      showSaveMsg("Your save file should be downloading. Keep it somewhere safe, and open it here on any device to load your game. If nothing downloads, copy your save code instead.");
    } catch (e) { showSaveMsg("This browser couldn't save a file. Copy your save code instead."); }
  };
  if (codeCache) put(codeCache); else prepCode().then(put, () => showSaveMsg("The save code couldn't be made."));
}
// Reads a save code (pasted, or from a file). A good one waits for Load it or Keep my game.
function checkCode(text, what) {
  savesBusy = true; pendingLoad = null;
  return decodeSave(text).then(r => {
    if (r.err) { showSaveMsg(r.err); return; }
    pendingLoad = { save: r.save, what };
    showSaveMsg("");
  }, () => showSaveMsg("That save code couldn't be read."));
}
function openSaveFile(file) {
  if (!file || !file.text || APP.screen !== "saves") return;
  file.text().then(t => checkCode(t, "This save file holds"), () => showSaveMsg("That file couldn't be read."));
}
// Loads a save in place of the game on this device, keeping that game as the backup
// A save code keeps this device's link to its cloud save, so saving to the cloud afterwards updates that
// cloud save instead of starting a new one
function adoptSave(d, cloud) {
  const link = APP && APP.cloud && APP.cloud.key ? APP.cloud : null, slot = (APP && APP.slot) || 1;
  keepBackup();
  APP = d.app; S = d.game && d.game.teams ? d.game : null; SEASON = d.season || null; CAREER = d.career || null; OTHER = d.other || null; THIRD = d.third || null;
  // The save goes into the career slot you're in, and brings its world (legacy.js)
  APP.slot = slot;
  settleWorld(d.names, d.world); nameAll();
  if (!APP.ex) newExhibition();
  if (cloud) APP.cloud = cloud; else if (link) APP.cloud = link;
  relinkCareer();
  if (SEASON && isMyGame() && S.phase === "final") recordMyGame();
  recordCareerSeason();
  APP.screen = "saves"; helpOpen = false;
  save();
  prepCode();
}
function cloudSaveNow(force) {
  savesBusy = true; cloudConflict = false; setSaveMsg("Saving to the cloud.");
  cloudSave(force).then(r => { cloudConflict = !!r.conflict; showSaveMsg(r.msg); }, () => showSaveMsg(CONN_ERR));
}
function cloudFindNow(text) {
  savesBusy = true; pendingLoad = null; setSaveMsg("Looking for the cloud save.");
  cloudFind(text).then(r => {
    if (r.found) { cloudConflict = false; pendingLoad = { save: r.found.save, cloud: r.found.cloud, what: `The cloud save from ${dateText(r.found.cloud.at)} holds` }; }
    showSaveMsg(r.found ? "" : r.msg);
  }, () => showSaveMsg(CONN_ERR));
}
// The saves screen's buttons. Returns false for anything else.
function savesAct(a) {
  switch (a) {
    case "saves": openSaves(); scrollTop(); return true;
    case "copycode": copyCode(); return true;
    case "savefile": saveFile(); return true;
    case "loadcode":
      if (!importText.trim()) setSaveMsg("Paste a save code into the Paste a save code box first.");
      else if (!savesBusy) checkCode(importText, "This save code holds");
      return true;
    case "loadyes": {
      if (!pendingLoad) return true;
      const L = pendingLoad; pendingLoad = null; cloudConflict = false;
      adoptSave(L.save, L.cloud);
      exportText = ""; importText = "";
      setSaveMsg(`Loaded: ${saveSummary(currentSave())}. The game you had before is kept as a backup on this screen.${!L.cloud && APP.cloud && APP.cloud.key ? ` Save to the cloud now to put it in your cloud save, ${keyText(APP.cloud.key)}.` : ""}`);
      return true;
    }
    case "loadno": pendingLoad = null; setSaveMsg("You kept the game on this device."); return true;
    case "undoload": {
      if (!confirmed("undoload")) return true;
      const b = readBackup(), r = b ? checkSave(b) : null;
      if (!r || r.err) { setSaveMsg(r ? r.err : "There's no backup to switch back to."); return true; }
      adoptSave(r.save, null);
      exportText = "";
      setSaveMsg(`Switched back: ${saveSummary(currentSave())}. The game you just left is the backup now, so you can switch again.`);
      return true;
    }
    case "cloudsave": if (!savesBusy) cloudSaveNow(false); return true;
    case "cloudforce": if (!savesBusy) cloudSaveNow(true); return true;
    case "cloudfind": if (!savesBusy) cloudFindNow(cloudKeyText); return true;
    case "clouddelete": {
      if (savesBusy || !APP.cloud || !APP.cloud.key || !confirmed("clouddelete")) return true;
      savesBusy = true; cloudConflict = false; setSaveMsg("Deleting the cloud save.");
      cloudDelete().then(r => showSaveMsg(r.msg), () => showSaveMsg(CONN_ERR));
      return true;
    }
    case "cloudpull": if (!savesBusy && APP.cloud && APP.cloud.key) cloudFindNow(APP.cloud.key); return true;
    case "persist": askPersist().then(v => showSaveMsg(v ? "Your browser will keep the game's storage." : "Your browser said no for now. Installing the game as an app, or adding it to your Home Screen, usually changes that.")); return true;
  }
  return false;
}
