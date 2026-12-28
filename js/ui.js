// Friday to Sunday: the app, the main menu, the exhibition, and screen reader support
"use strict";
const SAVE_KEY = "friday-to-sunday-v1";
// Version of the game code. Raise it by 1 with every release (GitHub Pages and itch.io together).
// Saves record it, so older saves can be upgraded when they load.
const BUILD = 28;
// The players' Discord server and the contact form (main menu, How to play, support page)
const DISCORD_URL = "https://discord.gg/AJyaS2CdY";
const CONTACT_URL = "https://docs.google.com/forms/d/e/1FAIpQLSc91eMuUMB3YPctlmEdd_t9hAssYmMKs3LLN4PpvJBwI7OUrg/viewform";

/* ---------- The app ---------- */
// APP holds everything outside the game itself:
//   screen: "home" (the main menu), "exhibition", "newcoach", "coach", "pick", "season", "week",
//     "standings", "schedule", "bracket", "summary", "simming", "roster", "player", "depth", "practice",
//     "install", "preport", "scout", "saves" or "game"
//   ex: the exhibition matchup { seed, schools: [home, away], you: 0, 1 or "watch", styles: { off, def } }
//   view: what the roster screens show { ctx, team, pair, player, back, edit, sel } (ui_depth.js)
//   weekView, weekFrom: the week the results screen shows, and the screen that opened it
//   reportNext: "kickoff" when the practice report leads straight into the game
//   scoutBack: the screen the scouting report goes back to
//   coachDraft: the coach being created (ui_career.js), coachBack: the screen your coach's page goes back to
//   cloud: this game's cloud save { key, ver, at } (cloud.js)
// S (engine.js) is the game being played, SEASON (season.js) the season, and CAREER (career.js) your
// coach and the seasons you've finished.
let APP = null;
// An exhibition between two made-up 1A schools, two power-conference college programs (level "col"),
// or two pro teams (level "pro")
const EX_LEVELS = { hs: { cls: "1A", name: "Class 1A", say: "High school: a new matchup between two 1A schools.", desc: "Two made-up small schools, under high school rules." },
  col: { cls: "P4", name: "College", say: "College: a new matchup between two college programs.", desc: "Two made-up power-conference college programs, under college rules." },
  pro: { cls: "PRO", name: "Pros", say: "Pros: a new matchup between two pro teams.", desc: "Two made-up pro teams, under pro rules." } };
const exLevel = () => EX_LEVELS[APP.ex && APP.ex.level] ? APP.ex.level : "hs";
function newExhibition(level) {
  level = EX_LEVELS[level] ? level : "hs";
  const seed = newSeed(), g = dice(seed), towns = new Set(), colors = new Set(), mascots = g.shuffle(MASCOTS), col = level === "col";
  const cls = EX_LEVELS[level].cls, town = () => col ? g.pick(COLLEGE_FORMS[0])(townName(g, towns)) : undefined;
  const h = genSchool(g, { id: "h", cls, mascot: mascots[0], towns, town: town(), colorsTaken: colors });
  const v = genSchool(g, { id: "v", cls, mascot: mascots[1], towns, town: town(), colorsTaken: colors, otherAbbr: h.abbr });
  APP.ex = { seed, level, schools: [h, v], you: 0, styles: { off: h.off, def: h.def } };
}
// Your job in an exhibition: the head coach (""), or a coordinator calling one side for a computer head coach
const exRole = () => (APP.ex && APP.ex.you !== "watch" && COORD_ROLES[APP.ex.role] ? APP.ex.role : "");
const EX_ROLE_DESC = {
  oc: "You call the offense. The computer head coach calls the defense and the kicking game, and decides fourth downs, tries after touchdowns and timeouts.",
  dc: "You call the defense. The computer head coach calls the offense and the kicking game, and decides timeouts and penalties." };
function startExhibition() {
  const ex = APP.ex, you = ex.you, mine = i => you === i;
  const next = i => mine(i) && ex.nextDepth && ex.nextDepth.team === i ? ex.nextDepth.depth : null;
  // A coordinator brings his own style for his side; the head coach's style runs the other
  const role = COORD_ROLES[ex.role] ? ex.role : "", st = role === "oc" ? { off: ex.styles.off } : role === "dc" ? { def: ex.styles.def } : ex.styles;
  initGame({ level: EX_LEVELS[ex.level] ? ex.level : "hs", cpu: [!mine(0), !mine(1)], role: [mine(0) ? role : "", mine(1) ? role : ""], styles: [mine(0) ? st : null, mine(1) ? st : null],
    rot: [mine(0) ? ex.rot : "normal", mine(1) ? ex.rot : "normal"], depth: [next(0), next(1)] }, ex.schools);
  // There's no practice in an exhibition: both teams know their schemes' own plays at solid or better
  S.teams.forEach((t, i) => { if (t.mastery) offBook(i).concat(defBook(i)).forEach(id => { if (isSchemeId(id)) t.mastery[id] = Math.max(t.mastery[id] || 0, SCHEME_SOLID); }); });
  // Each team's staff plans the game from the plays it knows best (Milestone 8)
  planBoth(null);
  // A depth chart for the next game only is used up by this game
  ex.nextDepth = null; ex.depthMode = "always";
  APP.screen = "game";
}
// A school as the exhibition screen shows it: with your changes for the next game, if any
const homeTeam = i => APP.ex.nextDepth && APP.ex.nextDepth.team === i ? Object.assign({}, APP.ex.schools[i], { depth: APP.ex.nextDepth.depth }) : APP.ex.schools[i];
const teamTown = tm => tm.town || tm.school;
const teamMascot = tm => tm.mascot || tm.name;
// A game that hasn't finished: in progress, in the exhibition or the season
const liveGame = () => !!(S && S.teams && S.phase !== "final");
const liveExhibition = () => liveGame() && !S.season;
const liveSeasonGame = () => liveGame() && !!S.season;

/* ---------- Saving ---------- */
// The whole app saves on the device after every tap: the season, and the game in progress
// other: the world next to yours (the college world while you coach high school, and the other way);
// third: the world left (the pro league, or the high school state while you coach in the pros)
// at: when it was saved, so loading can take the newer of the two copies (store.js). It comes right
// after v, near the start of the text, where newerSave() looks for it.
// names: the names you've given this career's teams (names.js), so a save code brings them along
const currentSave = () => ({ v: 1, at: Date.now(), build: BUILD, app: APP, game: S, season: SEASON, career: CAREER, other: OTHER, third: THIRD, names: namesNow() });
// (returns the text it saved)
function save() {
  let text;
  try { text = JSON.stringify(currentSave()); } catch (e) { return null; }
  storeText(SAVE_KEY, text, saveFailed);
  return text;
}
// Neither IndexedDB nor localStorage took the save: say so once, and keep a warning on every screen
// (render) until a save works again
function saveFailed() {
  if (typeof document === "undefined") return;
  render();
  if (!storeState.warned) { storeState.warned = true; announce("Warning: this device couldn't save your game. Make a save code or a cloud save now, from Cloud saves and save codes on the main menu."); }
}
function loadSaved() {
  let ls = null;
  try { ls = localStorage.getItem(SAVE_KEY); } catch (e) { /* none */ }
  const text = newerSave(ls, idbLoaded.save);
  try { const s = JSON.parse(text || "null"); return s && s.v === 1 && s.app && s.app.ex ? upgradeSave(s) : null; } catch (e) { return null; }
}
// A save from an older version gets what's new since then
function upgradeSave(s) {
  // Version 2: fatigue and rotation in a game in progress
  const g = s.game;
  if (g && g.teams) g.teams.forEach(t => { if (!t.rot) t.rot = "normal"; t.players.forEach(p => { if (p.en == null) p.en = 100; if (p.rest == null) p.rest = false; }); });
  // Version 3: the season. The exhibition moved off the main menu, and roster screens say whose
  // depth chart they show.
  const v = s.app.view;
  if (v && !v.ctx) { v.ctx = v.back === "game" ? "game" : "ex"; if (v.back === "home") v.back = "exhibition"; }
  if ((s.build || 0) < 3 && s.app.screen === "home") s.app.screen = "exhibition";
  // Version 4: practice, playbooks and injuries. Every school that keeps its roster gets a playbook
  // from its schemes, and the season gets a practice plan.
  const book = sc => { if (sc && sc.players && !sc.mastery) sc.mastery = genMastery(dice(hashSeed(`${sc.seed || 0}:${sc.id}:book`)), (sc.coach && sc.coach.off_style) || sc.off, (sc.coach && sc.coach.def_style) || sc.def); };
  if (s.app.ex) s.app.ex.schools.forEach(book);
  const se = s.season;
  // There are no report cards in the pros: anyone a pro team lost to one (a bug) plays again
  if (se && se.lvl === "pro" && se.schools) for (const id in se.schools) {
    const sc = se.schools[id];
    if (sc.players) sc.players.forEach(p => { if (p.inj && p.inj.at === "grades") delete p.inj; });
  }
  if (se && se.schools) {
    Object.values(se.schools).forEach(book);
    if (!se.plan) Object.assign(se, { plan: Object.assign(newPlan(), { fresh: 1 }), practice: null, cpuWeek: Math.max(0, (se.week || 1) - 1), film: null, injLog: {} });
    const me = se.myId && se.schools[se.myId];
    if (me && me.players) me.players.forEach(p => { if (p.o0 == null) p.o0 = ovr(p, p.pos); });
  }
  // Version 5: your career. A season already under way keeps its unnamed coach, who can be named on
  // his page; a season still waiting for its school is dropped, to start with a new coach.
  if (!s.career && (s.build || 0) < 5) {
    const me = se && se.myId && se.schools && se.schools[se.myId];
    if (me && me.coach) { me.coach.you = true; s.career = { v: 1, coach: me.coach, seasons: [] }; }
    else if (se) { s.season = null; if (["pick", "season"].includes(s.app.screen)) s.app.screen = "home"; }
  }
  // Version 6: more seasons. A season gets its year, the state its first year and seed, and every
  // school its first tradition. A season already under way had no camp; one still waiting for its
  // school gets camp.
  const se6 = s.season;
  if (se6 && se6.schools && se6.year == null) {
    const y = thisYear(), picking = se6.phase === "pick";
    Object.assign(se6, { world: se6.seed, year: y, year0: y, pre: picking ? PRESEASON_WEEKS : 0, camp: 0, history: [] });
    if (picking) se6.cpuWeek = -PRESEASON_WEEKS;
    Object.values(se6.schools).forEach(sc => { if (sc.trad0 == null) sc.trad0 = sc.trad; });
  }
  // Version 8: the offseason program. Your coach gets Program building (40, or 42 for an unnamed
  // coach from before you could create one), and the season a summer plan.
  const co = s.career && s.career.coach;
  if (co && co.pbd == null) co.pbd = co.bg ? COACH_START : COACH_LEVEL["1A"];
  // Version 12: college recruiting. Your coach gets Recruiting, as Program building came.
  if (co && co.rct == null) co.rct = co.bg ? COACH_START : COACH_LEVEL["1A"];
  // Milestone 17: Media, for press conferences
  if (co && co.med == null) co.med = co.bg ? COACH_START : COACH_LEVEL["1A"];
  if (se6 && se6.schools && !se6.summer) se6.summer = newSummer();
  // Version 9: the whole state, 1A to 6A. A state from before then gets the other five classes. (Only
  // a high school season: a college or pro season isn't the state.)
  const hsSe = se6 && se6.schools && !se6.lvl ? se6 : null;
  if (hsSe) { if (!hsSe.cls) hsSe.cls = "1A"; addClasses(hsSe); }
  // Version 10: money and college offers. Every school gets boosters and facilities.
  if (hsSe) moneyInit(hsSe);
  // A save made while coaching in college or the pros could get the state's high schools added to
  // that world on loading (fixed November 2026): take them back out
  [s.season, s.other, s.third].forEach(w => {
    if (!w || !w.lvl || !w.schools) return;
    const fits = w.lvl === "pro" ? (c => c === "PRO") : (c => !!COL_LEVELS[c]);
    for (const id in w.schools) if (!fits(w.schools[id].cls)) delete w.schools[id];
    if (w.cls === "1A") w.cls = null;
  });
  // Version 11: the college world, built from the state's seed for the season's year
  if (se6 && se6.schools && se6.lvl !== "col" && !s.other) s.other = newColSeason(se6.world, se6.year, null, 1);
  // Version 13: five years of eligibility for every college player, and no redshirts. A player who
  // had used his redshirt year moves up a class, and the classes on paper are a fifth of a roster.
  [s.season, s.other].forEach(w => {
    if (!w || w.lvl !== "col" || w.fiveYears) return;
    Object.values(w.schools).forEach(sc => {
      for (const y in sc.classes || {}) sc.classes[y].n = Math.round(sc.classes[y].n * .8);
      (sc.players || []).forEach(p => { if (p.rs) p.yr = Math.min(13, p.yr + 1); delete p.rs; delete p.rsNow; });
    });
    w.fiveYears = true;
  });
  // Version 14: the pro league, built from the state's seed for the season's year
  const base = [s.season, s.other].find(w => w && w.world != null);
  if (base && !s.third && ![s.season, s.other].some(w => w && w.lvl === "pro")) s.third = newProSeason(base.world, base.year);
  // Version 15: pro contracts and the cap. A pro league from before them gets contracts and practice squads.
  [s.season, s.other, s.third].forEach(w => {
    if (!w || w.lvl !== "pro") return;
    if (!w.cap) w.cap = capFor(w.year);
    inWorld(w, () => Object.values(w.schools).forEach(t => { if (!isFull(t) && !t.psr) proLeagueContracts(t, dice(hashSeed(`${t.seed}:ct`)), w.year); }));
  });
  // November 2026: fundamentals became one area (all the position groups at once). A plan from before
  // gets one fundamentals weight from its six position groups.
  [s.season, s.other, s.third].forEach(w => { if (w && w.plan && w.plan.areas) w.plan.areas = fundPlan(w.plan.areas); });
  // Version 19: playbooks and schemes (Milestone 7). Every playbook gets its schemes' own plays: the
  // scheme it runs now at solid, so no career in progress is set back, and every other at 0.
  if ((s.build || 0) < 19) {
    [s.season, s.other, s.third].forEach(w => { if (w && w.schools) Object.values(w.schools).forEach(fillSchemes); });
    if (s.app && s.app.ex) s.app.ex.schools.forEach(fillSchemes);
    if (s.game && s.game.teams) s.game.teams.forEach(fillSchemes);
  }
  // Version 20: practice by block counts (November 2026). A plan's weights become the whole blocks
  // they shared out, adding up to ten.
  if ((s.build || 0) < 20) [s.season, s.other, s.third].forEach(w => { if (w && w.plan && w.plan.areas) { if (!w.plan.fresh) w.plan.areas = weightPlan(w.plan.areas); delete w.plan.fresh; } });
  // Version 21: worlds, five careers and a coach's age (Milestone 9). A coach from before ages is 35 in
  // his first season. (A save with no slot is the career in slot 1: startNow.)
  if (s.career && s.career.coach && s.career.coach.born == null) s.career.coach.born = legacyBorn(s.career, s.season);
  // December 2026: next spring's draft class, if it was made while you coached in college, held only your
  // own players (pdraft.js). It gets the rest, and every prospect his level.
  const ws = [s.season, s.other, s.third].filter(Boolean);
  repairDraft(ws.find(w => w.lvl === "pro"), ws.find(w => w.lvl === "col"), s.career && s.career.job);
  s.build = BUILD;
  return s;
}

/* ---------- The main menu ---------- */
function vHome() {
  const live = liveGame(), me = SEASON && SEASON.myId ? mySchool() : null, c = CAREER && CAREER.coach;
  const restart = `<button class="btn ghost" data-a="newcareer">${confirming === "newcareer" ? "Tap again to start over" : "Start a new career"}</button>`;
  let season;
  // Where the season stands: its week, camp, or the offseason, and the button that picks it up
  const ph = SEASON && SEASON.phase, when = ph === "over" ? `${SEASON.year} season over` : ph === "offseason" ? `${SEASON.year} offseason` : ph === "preseason" ? `${SEASON.year} preseason camp` : SEASON ? weekName(Math.min(SEASON.week, LAST_WEEK)) : "";
  const go = ph === "over" ? ["summary", "Season summary"] : ph === "offseason" ? ["season", "Continue the offseason"] : ph === "preseason" ? ["season", "Back to camp"] : ["season", "Continue the season"];
  const age = c && coachAge(c) != null ? `, ${coachAge(c)}` : "";
  if (CAREER && CAREER.wait) season = `<section class="panel">
      <span class="eyebrow">${SEASON.year}</span>
      <h2 class="h2small">Between coaches</h2>
      <p class="muted">${esc(`${coachFullName(c)} has retired. The next coach starts at a 1A school in District ${SEASON.district}.`)}</p>
      <button class="btn" data-a="lgnext">Create the next coach</button>
      <div class="choices"><button class="btn ghost" data-a="coaches">Coaches page</button>${restart}</div>
    </section>`;
  else if (me) season = `<section class="panel teamcard" style="--team:${me.color}">
      <span class="eyebrow">${esc(coachFullName(c))}${age} · ${when}</span>
      <h2 class="h2small">${esc(nameOf(me.id))}</h2>
      <p class="muted">${esc(ph === "offseason" ? (marketClosed() ? "The seniors are graduating. The next season starts with camp." : "The job market is open.") : ph === "preseason" ? `Camp week ${SEASON.camp} of ${SEASON.pre}. No games yet.` : SEASON.lvl === "col" ? colStatus() : inPros() ? proStatus() : seasonStatus())}</p>
      <button class="btn" data-a="${go[0]}">${go[1]}</button>
      <div class="choices"><button class="btn ghost" data-a="coach">Your coach</button>${restart}</div>
    </section>`;
  else if (c && SEASON) season = `<section class="panel">
      <span class="eyebrow">${esc(coachFullName(c))}</span>
      <h2 class="h2small">Looking for a job</h2>
      <p class="muted">Eight schools in District ${SEASON.district} need a head coach.</p>
      <button class="btn" data-a="season">Pick your school</button>
      <div class="choices"><button class="btn ghost" data-a="coach">Your coach</button>${restart}</div>
    </section>`;
  else season = `<section class="panel">
      <span class="eyebrow">Career</span>
      <h2 class="h2small">Your first head coaching job</h2>
      <p class="muted">Create your coach and take over a small 1A school. Play a ten-game schedule, win your district, and make a run in the state playoffs.</p>
      <button class="btn" data-a="career">${APP.coachDraft ? "Finish creating your coach" : "Start a career"}</button>
    </section>`;
  return `
    <div class="masthead">
      <p class="eyebrow">High school football</p>
      <h1>Friday to <em>Sunday</em></h1>
      <p class="muted">Coach a small-town team. Call every play.</p>
    </div>
    ${live ? `<section class="panel"><p>${S.season ? "Your season game" : "An exhibition game"} is in progress: ${esc(boardSummary())}</p><button class="btn" data-a="resume">Back to the game</button></section>` : ""}
    ${season}
    <section class="panel">
      <span class="eyebrow">Exhibition</span>
      <p class="muted">One game between two made-up schools, to try a scheme or just watch.</p>
      <button class="btn ghost" data-a="exhibition">Exhibition game</button>
    </section>
    <section class="panel">
      <span class="eyebrow">Saves</span>
      <p class="muted">The game saves on this device as you play. Save to the cloud or keep a save code to play on another device.</p>
      <button class="btn ghost" data-a="saves">Cloud saves and save codes</button>
    </section>
    <section class="panel">
      <span class="eyebrow">Players</span>
      <p class="muted">Talk about the game with other players, share names files, and suggest what comes next.</p>
      <div class="choices"><a class="btn ghost" href="${DISCORD_URL}" target="_blank" rel="noopener">Join the Discord</a><a class="btn ghost" href="${CONTACT_URL}" target="_blank" rel="noopener">Send feedback</a></div>
      <button class="btn ghost" data-a="changelog">What's new in version ${esc(CHANGELOG[0].v)}</button>
    </section>
    ${tipsPanel()}
    <section class="panel">
      <span class="eyebrow">More</span>
      <div class="choices"><button class="btn ghost" data-a="moreapps">More apps by me</button><button class="btn ghost" data-a="settings">Settings</button></div>
    </section>
    <section class="panel">
      <span class="eyebrow">Careers</span>
      <p class="muted">Keep up to five careers, each with its own teams, names and history.</p>
      <div class="choices"><button class="btn ghost" data-a="careers">Careers</button>${CAREER ? `<button class="btn ghost" data-a="coaches">Coaches page</button>` : ""}</div>
    </section>
    ${CAREER ? `<section class="panel">
      <span class="eyebrow">History</span>
      <p class="muted">Champions, awards, every program's story, rivalries and your record books.</p>
      <button class="btn ghost" data-a="history">History</button>
    </section>` : ""}
    <section class="panel">
      <span class="eyebrow">Names</span>
      <p class="muted">Upload a names file, use the names from another save slot, or rename any school, conference or bowl yourself. Prestige, colors, rivalries and conference moves are here too.</p>
      <button class="btn ghost" data-a="names">Rename schools and teams</button>
    </section>
    ${godMenuPanel()}`;
}

/* ---------- The exhibition ---------- */
function styleCfgHtml(isOff) {
  const ids = isOff ? offStylesAt(exLevel()) : DEF_STYLE_IDS, book = isOff ? OFF_STYLES : DEF_STYLES, cur = APP.ex.styles[isOff ? "off" : "def"] || "bal";
  const a = isOff ? "ostyle" : "dstyle", lbl = isOff ? "Offensive style" : "Defensive style";
  return `<div style="display:grid;gap:6px" role="group" aria-label="${lbl}"><span class="eyebrow" aria-hidden="true">${lbl}</span><div class="seg grid2">
      ${ids.map(id => `<button data-a="${a}" data-v="${id}" aria-pressed="${cur === id}">${book[id].short}</button>`).join("")}
    </div><p class="muted styledesc">${esc(book[cur].desc)}</p></div>`;
}
// One sentence about a school
function schoolLine(s) {
  const two = twoWayStarters(s).length;
  return `Coach ${coachName(s.coach)}. ${OFF_STYLES[s.off].name} offense, ${DEF_STYLES[s.def].name} defense. ${plural(s.players.length, "player")}, ${two} of them starting on both sides of the ball.`;
}
// Unit by unit, two schools side by side (column headings la and lb, the abbreviations by default)
function matchupTable(a, b, la, lb) {
  const ua = unitRatings(a), ub = unitRatings(b);
  const rows = [["Quarterback", "qb"], ["Running back", "rb"], ["Receivers", "wr"], ["Run blocking", "runBlock"], ["Pass protection", "passPro"],
    ["Run defense", "runD"], ["Pass rush", "passRush"], ["Coverage", "cover"], ["Kicker", "k"], ["Punter", "p"]];
  return `<div class="tablewrap flush"><table aria-label="Matchup by unit">
    <thead><tr><td></td><th scope="col">${esc(la || a.abbr)}</th><th scope="col">${esc(lb || b.abbr)}</th></tr></thead>
    <tbody>${rows.map(([l, k]) => `<tr><th scope="row">${l}</th><td>${ua[k]}</td><td>${ub[k]}</td></tr>`).join("")}</tbody></table></div>`;
}
function vExhibition() {
  const ex = APP.ex, [h, v] = [homeTeam(0), homeTeam(1)], live = liveExhibition(), blocked = liveSeasonGame();
  const card = (s, i) => `<section class="panel teamcard" style="--team:${s.color}">
      <p class="eyebrow">${i ? "Visitors" : "Home"} · ${isPro(s.cls) ? "Pros" : isCollege(s.cls) ? "College" : `Class ${s.cls}`}</p>
      <h3>${esc(s.town)} ${esc(s.mascot)}</h3>
      <p class="muted">${esc(schoolLine(s))}</p>
      <button class="btn ghost" data-a="roster" data-t="${i}">Roster and depth chart</button>
    </section>`;
  const youBtn = (val, label) => `<button data-a="you" data-v="${val}" aria-pressed="${String(ex.you) === String(val)}">${label}</button>`;
  return `
    <div class="masthead">
      <p class="eyebrow">Exhibition game · ${EX_LEVELS[exLevel()].name}</p>
      <h2 data-focus tabindex="-1">${esc(v.town)} at ${esc(h.town)}</h2>
      <p class="muted">${EX_LEVELS[exLevel()].desc} Every player is rated, and the ratings decide how well each call works.</p>
      <div style="display:grid;gap:6px" role="group" aria-label="Level"><span class="eyebrow" aria-hidden="true">Level</span><div class="seg">
        ${[["hs", "High school"], ["col", "College"], ["pro", "Pros"]].map(([v, nm]) => `<button data-a="exlevel" data-v="${v}" aria-pressed="${exLevel() === v}">${nm}</button>`).join("")}
      </div></div>
    </div>
    ${live ? `<section class="panel"><p>This game is in progress: ${esc(boardSummary())}</p><button class="btn" data-a="resume">Back to the game</button></section>` : ""}
    ${card(h, 0)}${card(v, 1)}
    <section class="panel">
      <span class="eyebrow">Matchup</span>
      ${matchupTable(h, v)}
    </section>
    <section class="panel">
      <div style="display:grid;gap:6px" role="group" aria-label="You coach"><span class="eyebrow" aria-hidden="true">You coach</span><div class="seg">
        ${youBtn(0, esc(h.mascot))}${youBtn(1, esc(v.mascot))}${youBtn("watch", "Just watch")}
      </div></div>
      ${ex.you === "watch" ? `<p class="muted styledesc">Both teams are coached by the computer. Tap through the plays, or sim to the end.</p>` : `
      <div style="display:grid;gap:6px" role="group" aria-label="Your job"><span class="eyebrow" aria-hidden="true">Your job</span><div class="seg">
        ${[["", "Head coach"], ["oc", "Offensive coordinator"], ["dc", "Defensive coordinator"]].map(([v, nm]) => `<button data-a="exrole" data-v="${v}" aria-pressed="${exRole() === v}">${nm}</button>`).join("")}
      </div>${exRole() ? `<p class="muted styledesc">${EX_ROLE_DESC[exRole()]}</p>` : ""}</div>
      ${exRole() !== "dc" ? styleCfgHtml(true) : ""}${exRole() !== "oc" ? styleCfgHtml(false) : ""}
      <div style="display:grid;gap:6px" role="group" aria-label="Audibles and disguises"><span class="eyebrow" aria-hidden="true">Audibles and disguises</span><div class="seg">
        <button data-a="exaud" data-v="1" aria-pressed="${audPref}">On<span class="sr-only">. </span><br><small class="muted">Read the look, change the play</small></button>
        <button data-a="exaud" data-v="0" aria-pressed="${!audPref}">Off<span class="sr-only">. </span><br><small class="muted">Faster, no stop at the line</small></button>
      </div></div>`}
      ${blocked ? `<p>Your season game is in progress. Finish it, or sim it, before you kick off an exhibition.</p><button class="btn" data-a="resume">Back to your season game</button>`
        : `<button class="btn" data-a="kickoff">${live ? "Start a new game" : "Kick off"}</button>`}
      <button class="btn ghost" data-a="newmatch">New matchup</button>
    </section>`;
}

/* ---------- How to play ---------- */
let helpOpen = false;
function vHelp() {
  const sec = (h, body) => `<section class="panel help"><h2>${h}</h2>${body}</section>`;
  const ul = items => `<ul class="hlist">${items.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const Rl = RULES.hs;
  return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday</p>
      <h1>How to <em>play</em></h1>
      <p class="muted">You're the head coach. Each snap, both sides call a play in secret, then the play runs. Your calls and your players decide it.</p>
    </div>
    ${sec("A snap, step by step", `<ol class="steps">
        <li>The offense picks its personnel (who's on the field) and a play, then locks it in.</li>
        <li>The defense sees the offense's personnel, but not the play. It picks a package and a call, and decides whether to show its real look or disguise it.</li>
        <li>The offense sees the defense's look at the line and can audible to a different play once. (You can turn audibles off for a faster game.)</li>
        <li>The play runs. The result names the players, and says who won the snap and why.</li>
      </ol>`)}
    ${sec("Your players", ul([
      "Every player is rated from 1 to 100 in speed, strength, awareness and the skills for each position. Each one has an overall rating at every position.",
      "Small-school starters mostly rate in the 30s to 50s. At a school this size most starters play both ways.",
      "The depth chart decides who's on the field for each personnel package. Spread sets put your fourth receiver out there; heavy sets bring in tight ends and a fullback.",
      "On every snap the players matter: the line against the front on runs, the protection against the rush, the passer and receiver against the coverage, the ball carrier against the tacklers.",
      "A quick quarterback slips some sacks and takes off when nobody's open. Kickers have a range set by their leg."
    ]))}
    ${sec("Your coach", ul([
      "A career starts with your coach: a name, a background and your schemes. Every new head coach starts at 40 in each rating, plus what the background brings.",
      "Offense and Defense give a small edge on every snap on that side of the ball. Special teams helps field goals, punts and kick coverage. Development speeds up your players' growth in practice. Motivation helps late in close games and in comebacks.",
      "Game management: at 45 and up, your staff gives the odds of converting on fourth down as a percentage. Below that, you get a rough idea.",
      "Scouting improves scouting reports and the edge from film study. At 45 and up, the same film time gives a fuller report. At 60 and up, your staff sometimes spots a disguised look at the line.",
      "A former quarterback's quarterbacks grow faster. A former lineman's linemen grow faster, and that coach's teams run the ball, and stop the run, a little better. A special teams ace's kickers and punters grow faster.",
      "When you sim a game, your ratings also decide how well your coach calls the plays.",
      "You bring your schemes to your new school. The team still knows its last coach's playbook, and learns yours in practice."
    ]))}
    ${sec("Your coordinators", ul([
      "As a head coach you have an offensive and a defensive coordinator, each rated for play-calling, game management, scouting and development. Development helps the players on that side of the ball grow a little faster, whoever calls the plays.",
      "Hire and fire from the end of the job market until week 1, on the Building tab. Better coaches want a bigger reputation or a prouder program. In college their salaries come out of a staff budget, apart from your players' money. In the pros the team pays whatever a coordinator costs, but the best ones want a good roster or a coach with a big reputation.",
      "College and pro coordinators sign for one to three years. In college, letting one go early costs a buyout from the staff budget, 60 percent of the salary each year that was left. A pro team pays it off at no cost to you. When a contract is up you can renew it, for at least 5 percent more and as much as a coach that good gets now. A winning college whose coach is doing well goes over budget to keep a coordinator, by renewing a contract or matching an offer, up to 20 percent after a season of three wins in four. It never goes over to hire somebody new. Whatever you don't settle by week 1, your staff renews or matches when the money's there.",
      "When you call your own plays, a coordinator still helps. Scouting gives a bigger edge on the calls you studied, and at 55 and up a fuller report: the offensive coordinator on their defense, the defensive coordinator on their offense. An offensive coordinator with a game management of 50 or more gives your fourth-down odds as a percentage. One who knows your scheme teaches its own plays up to 15 percent faster.",
      "Coordinators run your scheme. One who knows it already calls it better, and the others learn it over about a season.",
      "Coordinators get better with experience, the young ones fastest, and a good one at a winning program gets wanted elsewhere. Some leave to be head coaches. Others get an offer from a bigger program, which you can match in college, or in high school ask them to stay; the bigger the step up, the likelier they go anyway. When you take a new job, you can ask each of yours to come along.",
      "Who calls the plays, on the Roster tab, the game plan and the game itself, hands the offense, the defense or both to your coordinators. Their ratings take the place of yours on that side, your game plan still counts, and you can take it back any time. Sims use the same choice.",
      "While a coordinator calls plays, the possessions you don't call are read as one summary; Hear every play turns that off. With both sides handed off, the game stops before each possession. Real fourth-down decisions stop and ask you, and so does a close game late, once. Timeouts, tries, penalties, the toss and onside kicks can be yours or your staff's, or your staff can run the whole game."
    ]))}
    ${sec("XP and the skill tree", ul([
      "Your coach earns XP: 10 for a win and 20 for a playoff win, 15 for an upset (beating a team favored by 7 or more), 15 for beating your rival, 15 for making the playoffs, 40 for a district title, 60 for a state title, and 100 for coach of the year.",
      "Every 4 snaps your team wins are worth a point, whether you call the plays yourself or sim. A coordinator earns it for his own side of the ball.",
      "At the end of the season, every point your players' overall ratings went up is worth a point too.",
      "Spend XP on your coach's page. Raising a rating a point costs the rating minus 20, so 46 to 47 costs 26.",
      "The skill tree: seven branches (offense, defense, recruiting, player development, motivation and leadership, game management, and program building) of five skills each, learned in order down a branch, for 150, 200, 250, 300 and 400 XP. Each skill says what it does. The branch you build most names your coaching style.",
      "The skill tree replaced perks. A career that had perks got all the XP it spent on them back to spend."
    ]))}
    ${sec("The season around the games", ul([
      "High school: three weeks of spring practice in the offseason, and in the last week of camp an optional scrimmage against a school from another district. The staffs call it and nothing counts.",
      "Homecoming is the home game against the school with the least tradition: a big crowd, a little more home edge, and a win makes the boosters happier. Senior night is the last home game: the team plays fired up, and you can choose to start your healthy seniors.",
      "Rivalry week: each side plays to its coach's Motivation, and beating your rival is worth XP.",
      "Polls, on the Schedule tab: a class top 10 in high school; in college the writers' poll, the coaches' poll and, from week 10, the playoff committee's ranking, which picks the playoff field; power rankings in the pros.",
      "Awards, on the Schedule tab: players and coaches of the year, all-district and all-state teams, all-conference teams and All-Americans, All-Pro, and in college the Founders Trophy, with a watch list from week 7 and four finalists. Your players' honors go on their pages.",
      "The news, on Home: a preview of your game, the recap after it, preseason predictions, the week's big games, and in college and the pros the coaches on the hot seat.",
      "The news also carries the promises you made to the press, and whether you kept them."
    ]))}
    ${sec("Press conferences", ul([
      "Three reporters cover you at each job: a friendly one, a tough one, and one who loves numbers. They ask two questions after a regular game, and four after a rivalry or playoff game, at a new job, or when your job is in danger. A coordinator gets one.",
      "Every answer pleases somebody, and many annoy somebody else. You find out who after you give it.",
      "Locker room trust, 0 to 100, starts at 50 at each job. Players who trust you play a little better and are less likely to quit or transfer. Winning helps, and losing hurts.",
      "The boosters and your boss listen too. In the pros it's the owner, and if you're a coordinator it's your head coach.",
      "Reporters remember. Promise a win, stand by a player or ask for patience, and it can come back later. Dodge a hard question and you may get it again. Reporters who like you ask easier questions.",
      "Your Media rating grows as you answer, or for XP. It softens bad reactions, and at 50 and 70 it opens stronger answers to some questions.",
      "You can skip two a season for free. After that the reporters hold it against you. Going on to play your next game without answering counts as a skip, but weeks you sim don't. You can turn press conferences off on your coach's page, on the Career tab, for free."
    ]))}
    ${sec("Recruits and the draft", ul([
      "Every prospect's profile: hometown, high school, height and weight, rankings nationally, at his position and in his state, potential and development speed (estimates that sharpen with time on your board), personality and academics.",
      "Personality changes what he wants most: a winner, money first, playing time now, staying close to home, or loyal (he rarely flips). Development speed shows in his work ethic once he signs. Under 45 in academics, about a third don't qualify on signing day.",
      "In the college offseason, your juniors and seniors who could leave early show a draft projection. Ask up to three to stay: each one becomes much less likely to go.",
      "The top 330 draft prospects work out at the combine and the rest at their pro days. A workout better than his ratings promise raises his stock. Two first-round mock drafts are on the draft board.",
      "Your players in the pros, on the Career tab: everyone you coached whom the pros drafted, and where he is now. The Hall of Fame inducts players with long, great careers each year, and a coach with a great career when he retires."
    ]))}
    ${sec("Your money, your home and your contract", ul([
      "Your money and home, on the Career tab: each season's end pays your salary (and a teacher's salary in high school) and any incentives, takes out living costs and taxes, your home and your car, and pays 3 percent on savings. Short of money, the car goes, then the house.",
      "Homes from an apartment to a mansion, priced by the town; buy outright or with a mortgage, 20 percent down. Taking a job in another town sells your home. A family home holds a preseason team dinner (players grow faster through camp); a big home holds booster parties and, in college, recruits' visits.",
      "Cars from a used car to an exotic: a nicer one impresses recruits and the boosters a little.",
      "On a job offer, ask for more salary, another year, a bigger buyout or incentives, up to three asks. The school's patience shows in words; push past it and the offer is pulled.",
      "In college, your program's facilities change only through projects you pitch to the athletic director in the offseason: any facility (including an indoor practice facility, a recovery center and a recruiting lounge), a part of the stadium, an expansion or a new stadium. One pitch a year; an approved project needs a donor campaign, then a season or two to build. Name your stadium on the facilities screen. Bigger, fuller stadiums bring a home crowd edge, recruits and money for the football budget."
    ]))}
    ${sec("Getting around", ul([
      "Once you have a job, five tabs sit at the bottom of every screen but game day: Home, Schedule, Roster, Building and Career. The one you're on says it's the current page.",
      "Home is the week ahead. The yellow button right after its heading moves the season on: Sim this week, or the next week of camp. Under it are the starters who can't play and anything else waiting for you, then last week's news.",
      "Schedule has your games and stats, with the standings and the playoff picture (who'd be in if the season ended today, and your path), which becomes the bracket once the playoffs start. In college it has the top 25 too.",
      "Roster has your players by position, with practice, the game plan and your schemes. Building is how players come in: college offers, the program fund and hallway recruiting in high school; recruiting and the portal in college; the cap, the GM, the draft and free agency in the pros.",
      "Career is your coach, with history, the coaches page, your careers, names, saves and the main menu.",
      "Each tab remembers the last screen you opened in it. Tap the tab you're on to go back to its first screen."
    ]))}
    ${sec("The season", ul([
      "Pick your school from the eight in your district. You take over as head coach. Each school's card says what its last coach ran, and how much of your playbook it already knows.",
      "Every season opens with three weeks of preseason camp: practice, and no games. With no opponent to study, opponent prep time goes into install, so camp is the time to teach your plays. Hold each week's practice, or sim the rest of camp.",
      "Weeks 1 to 3 are against schools from other districts. Weeks 4 to 10 are the district schedule: you play everyone in your district once.",
      "The top two in each district make the 16-team state playoffs. Ties in the standings go to head-to-head, then the overall record, then point differential in district games, up to 14 points a game.",
      "District champions host the first round. After that the better record hosts, and the state championship is at a neutral site.",
      "Each week, play your game snap by snap or sim it. Your coach calls the plays in a sim, and your players' stats count either way.",
      "Key moments: the computer calls your game until it's close late, from the fourth quarter on with the score within 8, or in overtime. Then you take over and call it to the end. If it never gets close, the game sims to the end. Every snap your team wins counts for XP, whoever called it.",
      "Games between schools in your district run on the full game engine behind the scenes. The rest of the state is simmed from each team's ratings.",
      "Your schemes, rotation and depth chart carry from week to week. A depth chart for the next game only goes back to normal after that game.",
      "Once there's a state champion, the season summary has your record and finish, the games to remember, your leaders and who improved the most."
    ]))}
    ${sec("Your job", ul([
      "The state has six classes, 1A to 6A, from the smallest schools to the biggest. Bigger schools have bigger rosters and better players, and fewer of them play both ways. Every career starts at 1A.",
      "Before each season your school says what it expects, from its talent and its schedule. After the season, your grade is how you did against that: wins over what was expected, playoff wins, and a district or state title.",
      "Your reputation, from 0 to 100, moves with your grade each season, and more at a bigger class. It's what other schools look at.",
      "After the season, the athletic director reviews your job. Nobody is fired after his first season. After two, a coach whose seasons were both a win short of expectations or worse is fired. After that, it depends on how you've done over the years, and proud programs are less patient.",
      "Then coaches around the state retire and get fired, and those jobs open up. The job market lists the open jobs that are interested in you. Pursue one at a time: the school answers right away. Answer an offer right away, or stay where you are.",
      "If you're fired, someone always hires you, at worst the 1A school with the weakest roster.",
      "At a new job you keep your coach, XP, skills and schemes. The team keeps its own playbook, so yours gets installed in practice. A few of your best players may follow you.",
      "Head coaches are paid a stipend, more at bigger schools, with a raise for each of your first five seasons at a school."
    ]))}
    ${sec("Money and facilities", ul([
      "Every school has a booster club. Its enthusiasm follows your results, and boosters who care a lot make a bad season count more against your job.",
      "The program fund belongs to the school. Each offseason it gets the school's football money, booster giving and your fundraisers, and pays upkeep on the facilities first. What's left carries over.",
      "Fundraisers: the first is free, and each one after it takes a week of the summer program. A golf tournament needs boosters who are behind the team, and a booster banquet fires them up.",
      "Five facilities, each poor, basic, good, great or elite: the weight room (strength and summer attendance), the film room (opponent prep), the practice field (practice injuries), equipment (game injuries) and the locker room and stadium (booster money and hallway pitches).",
      "One-season purchases: team camp at a college, a summer strength coach, and a tutor for the season.",
      "Your own career earnings pay for coaching clinics, for XP, and you can give some to the program fund. In college and the pros, the offseason screen has bigger clinics and consultants, and in college you can give to the NIL collective: it goes to the transfer portal first, then to the next recruiting class."
    ]))}
    ${sec("College recruiting", ul([
      "Colleges look at your juniors and seniors: their overall, how far they could grow, and speed at the skill spots or strength on the lines. Bigger schools get seen more, and team camp and playoff games help.",
      "Offers come in the spring after the junior season, at team camp, after weeks 4 and 8 of the senior season, and after the playoffs.",
      "On signing day, after the season, each senior signs with the best tier that offered him. Tier 1 and Tier 2 offers need grades of 60, so study hall and a tutor matter.",
      "Signings earn XP, reputation and booster enthusiasm, and for four years every player you sent on helps your hallway pitches and brings out a few more freshmen."
    ]))}
    ${sec("College", ul([
      "Get to a high school reputation of 80 and small colleges call: Division III and Division II head coaching jobs. From there the climb is the FCS, then the rest of FBS, then the power conferences, on a separate college reputation. You can go back to high school any time a school wants you.",
      "College jobs come with a contract: a salary in real dollars, a number of years, a buyout if you're fired with years left, and sometimes a counteroffer when you're about to leave.",
      "College football has about 670 programs in five levels, with made-up names. A season is fall camp, 12 games, conference title games, a weekly top 25, bowls and a 12-team national playoff, and playoffs for the FCS, Division II and Division III. The national playoff takes the four power conference champions, the best-ranked team from the other FBS conferences, a power-conference independent in the top 12, and the best-ranked teams left.",
      "College rules: 15-minute quarters, a two-minute timeout in each half, the clock stopping for a first down only in the last two minutes of a half, kickoffs from the 35 with touchbacks at the 25 (a fair catch inside the 25 counts as one), no kicking tees, a missed field goal coming back to the line of scrimmage, and tries from the 3 that the defense can return for two points. In a blowout (a lead of 28 or more in the second half), Shorten the game lets the coaches and the referee agree to 12, 10 or 8-minute quarters for the rest of the game.",
      "College overtime: each team gets the ball at the 25. In the second overtime you must go for two, and from the third on it's one two-point play each.",
      "Rosters go up to 105, and nobody plays both ways. Every player has five years: freshman, sophomore, junior, senior and fifth-year senior, with no redshirts. Juniors and seniors who'd be drafted high may leave early for the pros, so it's rare in the lower divisions. Spring practice is four weeks with your practice plan.",
      "Recruiting: your board holds up to 30 prospects, from your old state and from out of state, rated in stars. Give each one a priority (top, high or normal): your staff's recruiting time each week is shared out by priority. Invite up to three to each home game, and a win in front of them helps. Make NIL offers from the class's money. A prospect commits when one school leads him by enough, and can flip until signing day, after the regular season.",
      "Your staff can fill the board, handle visits and make NIL offers up to a share of the money you set. A new coach rating, Recruiting, and the Recruiter skill make your staff's time count for more.",
      "Money for players: revenue sharing plus the booster collective, from about $12 million to $16 million a year at a power program down to nothing in Division III, which can't pay players. Every player has a fair pay at your program from his ratings and position.",
      "The transfer portal opens once a year, after the postseason. Underpaid starters and players stuck behind others may enter. Keep yours by matching what they want, or ask them to stay. Go after other programs' players with NIL offers; they decide when the window closes.",
      "Any school, conference, bowl or pro team, and the pro league itself, can be renamed from the main menu, along with each team's scoreboard abbreviation."
    ]))}
    ${sec("The pros", ul([
      "Win big at a power-conference program and pro teams call, once your college reputation is 75 or more: there's always at least one pro job to go after in your job market then, and its Class filter has a Pros button. The league is 32 teams in the Sunday League, in two conferences of four divisions. A season is camp and three preseason weeks of practice (no games to play), cutdown day, 17 games over 18 weeks with a bye, and a 14-team playoff to the Sunday Bowl. All of it can be renamed.",
      "Pro rules: the top pro league's, as of 2026, with the dynamic kickoff, extra points from the 15 and two-point tries the defense can return. A regular-season game tied after four quarters gets one 10-minute overtime, with two timeouts each, and can end in a tie. Playoff games go until someone wins.",
      "Players have ages instead of class years: they grow to a peak, then decline, earlier at running back and later at quarterback and kicker, and retire. Rosters are 90 in camp, 53 after cutdown day, with a practice squad of 16 and 48 dressed on game day. A player on injured reserve misses at least four games.",
      "The salary cap is real money: about $301 million in 2026, growing each year. A contract has a cap hit each year and guaranteed money, which becomes dead money if you cut him. Rookies are paid by where they were drafted.",
      "At first a general manager runs the roster: the draft, free agency, re-signing, trades and cuts. You call the plays, run practice and set the depth chart, and you can ask him for things: your needs, players to keep or let go, a free agent, a trade at one position. He goes along more often as your standing with him grows.",
      "Some contracts come with control of the roster, more often the bigger your pro reputation and the worse the team. With control, every move is yours, and your staff can handle cutdown day, the draft board, the late picks, undrafted free agents and trade offers.",
      "The draft: about 400 prospects from college football, including players you coached. Each one is a range of ratings that narrows as your staff scouts him and again at the combine. Set priorities for who gets scouted most, order your board, and make your picks in the draft room, or trade down.",
      "The offseason runs in the real pro order: re-signing, the franchise tag and fifth-year options; the new league year; five days of free agency; compensatory picks; the draft; and camp.",
      "Trades: players and picks for the next three drafts, from the offseason through the deadline, the Tuesday after week 9. Pick a team, add players and picks from both sides, and their answer reads out as you go: not close, they'd want more, a bit more, or they'd take that. Teams call with offers now and then, and trade with each other."
    ]))}
    ${sec("Coordinators", ul([
      "A second way up: take a coordinator job and you call one side of the ball for a computer head coach, at a bigger school or a higher level than would hire you to run the program. Coordinator jobs are in the job market beside head coaching jobs when they're a step up from the job you have. Pick Coordinator under Role to see every one that would have you, the steps down included.",
      "They open sooner: in high school, 24 points of reputation below the same school's head coaching job. College coordinator jobs open at a high school reputation of 55 for Division III and II, 65 for the FCS and 75 for the rest of FBS. Pro coordinator jobs open at a college reputation of 55 from a power-conference job, or 65 as a head coach in the rest of FBS.",
      "The cost: a coordinator's seasons move reputation at 0.7 of a head coach's, the head coach makes the big decisions, and he can let you go.",
      "On game day you call your side. The other side's plays are read as one drive summary when your next call comes up; the Hear every play button at the bottom of the game turns that off. The head coach decides the coin toss, fourth downs, tries after touchdowns, timeouts, penalties and the kicking game.",
      "As offensive coordinator, when he sends out a kicking unit on fourth and 3 or less, you can ask him to go for it, once a possession. He agrees more often the more he trusts you and the better the odds, and he remembers how it turned out.",
      "Your week is your side's: fundamentals for your position groups, install and opponent prep in practice, your side's scheme, and your side's positions on the depth chart. The head coach sets the contact, conditioning and recovery, and runs the program: there are no boosters, recruiting or cap for you.",
      "Your grade is three parts your side's points a game against what was expected, and one part the team's season. It moves your reputation and the head coach's trust in you, which is your job security.",
      "When the head coach is fired or retires, the school may offer you his job after a good year, the new coach may keep you, or he may bring his own staff, which pays out your contract and isn't a firing. When your head coach takes a bigger job, he may ask you to come with him.",
      "An exhibition can be played as either coordinator: pick your job on the exhibition screen."
    ]))}
    ${sec("The offseason", ul([
      "After the job market comes the offseason. Your seniors graduate, and the offseason screen shows who's leaving and who's coming back.",
      "Starting the next season, everyone else gets a summer older: players grow over the summer, a few leave the team, and a new class of freshmen comes out. How many depends on your school's size and tradition.",
      "Tradition follows results, a little each year, and better tradition brings out more freshmen, and better ones.",
      "The rest of the state moves on with you: every school graduates its seniors and brings in a new class, and the schedule is new each year.",
      "Your players keep their career stats. Their screens show what they did before this season."
    ]))}
    ${sec("The offseason program", ul([
      "Plan the summer on the offseason screen: eight weeks shared out among summer weights, a 7-on-7 league, youth camp, hallway recruiting and study hall.",
      "Summer workouts are voluntary. Players with more work ethic show up more, and so do more players under a coach with better Program building.",
      "Summer weights build strength and a little speed. 7-on-7 works on passing, catching, routes and coverage.",
      "Youth camp builds up your youth program: the next freshman classes come out bigger and better, and the effect lasts a few years if you keep it up.",
      "Hallway recruiting: talk to athletes from other sports, and kids who don't play anything, about coming out for football. You get one pitch, more with more summer time for it. Their interest, your Program building and your school's tradition decide who says yes. Those who do join next season.",
      "Grades: report cards come out after weeks 4 and 8. A player with poor grades can be ruled ineligible for the next two games, and the next player on the depth chart plays. Study hall raises the grades of the players who need it. A player's screen shows his grades.",
      "Program building is a coach rating like the others: more freshmen, more players at summer workouts, and more athletes saying yes."
    ]))}
    ${sec("Practice", ul([
      "Each week has ten practice blocks. Set how many blocks each area gets, a block at a time with the minus and plus buttons. Any you leave unset count as recovery. Presets give a quick start: Balanced, Install, Game prep and Rest.",
      "Fundamentals are individual periods: every position group works at the same time, quarterbacks, running backs and receivers, the offensive line, the defensive front, the secondary and the kickers, so one setting covers them all. A normal week of fundamentals is half the week. Growth depends on the player's work ethic, his year, your Development rating and the time spent, and slows as he nears his potential.",
      "Contact trades growth against injuries: shorts, shells or full pads. Conditioning builds stamina. Recovery means fewer practice injuries, faster healing and fresher legs on game day.",
      "Practice happens once a week, before the game. Hold it yourself to read the practice report first, or it happens on its own when you play or sim the game.",
      "The practice report lists only what changed: who got better, who got hurt, and the plays your team learned."
    ]))}
    ${sec("Playbook and mastery", ul([
      "Your team knows each play from 0 to 100. A small school starts out knowing about four plays on each side of the ball well, the core of its schemes.",
      "A play your team knows well is a small edge. A play it's still learning costs edge, and draws more flags and fumbles. The call sheet shows each play's mastery.",
      "Install time raises mastery. Pick up to three plays to focus on, or spread it over the whole playbook. Change your schemes and you'll have new plays to learn.",
      "The other team's coach calls the plays his team knows best, too."
    ]))}
    ${sec("The game plan", ul([
      "Each week, feature up to 4 plays and 4 calls for the opponent on the Game plan screen, from the week screen. A featured play is a little sharper when you call it, unless it's still new.",
      "Film study sets how many count: 2 a side with a light report, 3 with a full one, 4 with a heavy one, which also brings situation leans (run or pass, pressure or coverage, in short, medium and long yardage).",
      "Featured plays lead the call sheet under their own heading, and get the week's install focus unless you pick your own. Your staff calls them more in a sim.",
      "The plan stays the same week to week until you change it. At halftime you can swap two featured plays.",
      "The screen also says what the other coach will expect from you, from your film. Breaking a habit catches him calling the wrong thing. The other coach plans too, against your habits."
    ]))}
    ${sec("Schemes", ul([
      "Every team shares the 8 base plays on each side. Your scheme adds plays only it can call: three in high school, a fourth in college and a fifth in the pros. They're under their own heading on the call sheet.",
      "A scheme's plays are learned in practice. Every install session teaches them, and faster as a focus. Three weeks of heavy install in camp gets a new scheme to learning by week 1, solid around week 5 or 6, and mastered late in the year.",
      "A scheme's strengths count as far as its own plays are installed. Its weak spots count in full from the first day.",
      "You can change schemes any time, from the Schemes screen, with a second tap. The new scheme's plays start where they are (new, if your team has never run it), and the old scheme's are shelved at half, fading by half again each year.",
      "Sticking with a scheme pays: next year starts close to where this one ended, and each season your coach runs a scheme makes him 4 percent faster at installing it, up to 20. Balanced installs a quarter faster than the rest.",
      "The Schemes screen rates your roster for each scheme, for this year and next. It's advice only: the plays always run on your players' ratings.",
      "The Option is a high school and college offense, not run in the pros. A defense that didn't study film for it gives up more.",
      "In college and the pros, the offense can go up-tempo: a switch that keeps every snap it can no huddle, so the defense can't change personnel or disguise its look, and both sides tire faster."
    ]))}
    ${sec("Scouting", ul([
      "Opponent prep is film study of this week's opponent. A little time gives a short report; more gives their habits in short, medium and long yardage, the personnel they use, how often they blitz and disguise, and what beats their favorite calls.",
      "On snaps when they run a call you studied, your team gets a small edge.",
      "Every coach you play has watched your earlier games, and starts out knowing your habits. A good scout trusts that film more."
    ]))}
    ${sec("Injuries", ul([
      "Players get hurt now and then in games and in practice. Ball carriers, tacklers, tired players and players with poor health get hurt the most.",
      "Most injuries cost the rest of a game or the next one. Some cost weeks, and a few end the season.",
      "An injured player stays on your depth chart, and the next healthy player behind him plays. Rosters say who's hurt and for how long."
    ]))}
    ${sec("Depth chart and fatigue", ul([
      "Change the depth chart from your roster: pick a position, pick a player, then start him, move him up or down, or take him off. Reset to automatic puts everyone back by the ratings.",
      "Before a game, changes can apply to every game or to the next game only. After that game, the depth chart goes back to how it was.",
      "During a game, Change the lineup on the call sheet makes substitutions for the rest of that game.",
      "Players tire with every snap and recover on the bench, between quarters, at halftime and in timeouts. Two-way starters wear down the most, and a tired player plays below his ratings.",
      "Your rotation setting decides when tired starters take a breather: Keep starters in, Normal, or Rotate often. They only come out when a fresh backup is listed behind them."
    ]))}
    ${sec("Winning the call", ul([
      "Every play has calls it beats and calls that beat it. Inside Run gashes Cover 2 but runs into a Run Blitz; Deep Shot burns Man Coverage but dies against Prevent.",
      "Personnel matters too. Heavy sets run better, spread sets throw better, and each package matches up differently against Base, Nickel, Dime and Goal Line.",
      "A good call makes a good result more likely, never certain. Better players tilt every snap, and a good call can still beat a better team."
    ]))}
    ${sec("Audibles, disguises and styles", ul([
      "For faster play-calling, turn off Audibles and disguises, at the bottom of the call sheet. Neither team audibles or disguises, and each play runs as soon as both calls are in. Spotting disguises, from Scouting or the Disguise detector, does nothing while they're off. The choice is remembered for every game on this device, and you can turn it back on at any time.",
      "At the line, the offense sees a look like \"Eight in the box\" or \"Two high safeties,\" each with a hint about which call it usually means. Defenses can disguise it, at the cost of a step at the snap.",
      "Each team has an offensive style (Balanced, Air Raid, Ground &amp; Pound, West Coast, Option) and a defensive style (Balanced, Blitz-Happy, No-Fly Zone, Run Stuffers) that make some calls stronger and others weaker. Some calls share a look on purpose, so the hint names every call that can come out of it.",
      "Every coach has ratings too. The other team's coach scouts your habits as the game goes on."
    ]))}
    ${sec("High school rules", ul([
      `${Rl.qLen / 60}-minute quarters and three timeouts each half. There's no two-minute warning.`,
      "The clock stops for an incomplete pass, a change of possession, a score and a timeout, and starts again on the snap.",
      "Going out of bounds stops it until the snap only in the last two minutes of each half. Earlier, it starts again when the ball is ready for play.",
      "It also stops for a first down and after a penalty, and starts again when the ball is ready for play, so a little less time comes off.",
      `Kickoffs are from the ${Rl.kickoff.spot}. Any kick that reaches the end zone is a touchback at the ${Rl.kickoff.tb}, and nobody returns it.`,
      "A missed field goal is treated like a punt: into the end zone it's a touchback at the 20.",
      `Tries are from the ${100 - Rl.tryTwo}-yard line, so an extra point is a ${xpDistFor(Rl)}-yard kick. Plenty of small schools go for two.`,
      "Pass interference is 15 yards and doesn't give an automatic first down. Only roughing the passer or kicker does.",
      `A lead of ${Rl.runClock.margin} or more in the second half starts a running clock that keeps going for the rest of the game.`,
      `In the second half, with a lead of ${Rl.shorten.margin} or more either way, Shorten the game at the bottom of the game screen lets the coaches and the referee agree to shorter quarters for the rest of the game. It works in college too, but not in the pros.`
    ]))}
    ${sec("Overtime", ul([
      "There's no clock. Each team gets a series starting first and goal at the 10, and the defense can't score: a turnover just ends the series.",
      "A field goal can be kicked on any down. After both series, the team ahead wins. If it's still tied, there's another period, and the first choice goes to the other team.",
      "Each team gets one timeout per period, and nobody has to go for two."
    ]))}
    ${sec("Clock and situations", ul([
      "Late in a half: use timeouts, or go no huddle (faster snaps, but nobody can change personnel).",
      "Ahead in the 4th quarter: run the clock, using 36 to 39 seconds between plays. It can't be combined with no huddle.",
      "In the last two minutes of each half you can also spike the ball, or run a play to the sideline to stop the clock.",
      "With the ball, a timeout left and the clock running late in a half, Run it to 0:02, then timeout lets the clock run down before you call it, so your next snap, usually a field goal, is the last play of the half. With more time left than the play clock allows, the button names the time it will stop at instead.",
      "Fourth down: send out the punt team or field goal unit, or keep the offense on the field and go for it. The defense sees who runs on, and kicking units can run a fake.",
      "Punting: a regular punt, Pin it deep (a high, short kick aimed inside their 10, best from around midfield; your punter's accuracy decides how close he gets), or Boom it (as far as his leg allows, to flip the field when you're backed up, but it outkicks the coverage, so big returns happen, and it can sail into the end zone).",
      "Leading late with the other team out of timeouts, you can kneel to run out the clock.",
      "After your team scores, you can call an onside kick before the kickoff. High school teams don't have to announce one, so a surprise works a lot more often. Trailing in the last two minutes, you're asked every time."
    ]))}
    ${sec("Names, rivalries and history", ul([
      "Rename schools and teams, on the main menu, starts with Upload a names file: a text file, from another player or made from the template, that changes as many names as you like at once. Under it you can use the names from another save slot. Names belong to the career you're in, and starting a career, Team names picks the names it begins with.",
      "Download my names, on that screen, makes a file of every name you've changed, to keep or share. In the iPhone app, a download opens the share sheet: choose Save to Files.",
      "The same screen renames any school, conference, bowl or pro team by hand, and sets each school's prestige (its tradition, 1 to 99) and color. Prestige sets a new career's talent, boosters and facilities, and moves them in a career under way, except at your own school.",
      "Download the template to get every team, conference, bowl and rivalry in one file, with notes on each line. Fill it in, or ask an AI chatbot to fill it in with the ids kept, then upload it. The game lists any line it couldn't read, and why.",
      "Rivalries: every school starts with a rival. Rivals play every year: high schools in a non-district week, college rivals in one conference in the last week of conference play, and others early in the season. Name, start or end rivalries on the names screen. Every game counts in the series.",
      "Realignment: two college programs can swap places, conference and level, from the next season.",
      "In the college offseason, Next season's schedule lets you pick your non-conference opponents for the weeks before conference play. A lower level comes to you and a higher level only hosts. Your athletic director fills whatever you leave open.",
      "History, on the main menu, has every champion, the season's awards, any program's page (its record, titles, coaches, rivalries and recent seasons), and the record books of the programs you've coached.",
      "Starting a career, Where to start can be the full climb from a 1A school or anywhere: any high school, college program or pro team."
    ]))}
    ${sec("God mode", ul([
      "God mode is an extra for players who like full control. It's off unless you turn it on from the main menu, each career has its own, and nothing in the game needs it.",
      "On, it adds boxes to set any player's ratings, potential, work ethic, stamina and health, any team's prestige, and any coach's ratings. Your own coach's ratings and skills are set on his screen, for no XP.",
      "God mode tools, on the main menu and the week ahead, open any team, by group or by searching.",
      "Sim a win and Sim a loss play your game until it ends that way. This week's other games lets you pick who wins any game before it's played.",
      "In the pros, Force a trade makes any trade go through, for your team or between two others, whether or not the other team would take it, at any time of year."
    ]))}
    ${unlockOn() ? sec("College and Pros", ul([
      "High school is free, with as many careers as you like. So is your first college season, once for each player.",
      "College and Pros is a one-time purchase that opens the rest of college and the pros in every career. Anyone who had the game before version 1.13 has it already.",
      "A career that stops at the end of the free season stays saved. Unlock it any time, or take a high school job.",
      "Settings, on the main menu, has Restore purchase."
    ])) : ""}
    ${sec("Careers and retiring", ul([
      "Keep up to five careers, from Careers on the main menu, each with its own teams, names and history. Switching puts the one you're playing away first, so nothing is lost.",
      "Your coach gets a year older every season. His age never changes his ratings or his jobs.",
      "Retire from your coach's page, any time. The season and the offseason finish first. Then he goes on the coaches page, and the next coach starts at a small 1A high school, with every school where it stands."
    ]))}
    ${sec("Other players", `<p>Join the <a href="${DISCORD_URL}" target="_blank" rel="noopener">Friday to Sunday Discord</a> to talk about the game, share your names files, and suggest what comes next. Bugs and ideas can also go through the <a href="${CONTACT_URL}" target="_blank" rel="noopener">contact form</a>.</p>`)}
    ${sec("Saves", ul([
      "The game saves on this device after every tap.",
      "Save to the cloud to get a 12-character cloud save code. Enter it on another device to load your game there. Anyone with the code can load or replace that save, so keep it like a password.",
      "If the cloud save was changed on another device since you last saved or loaded it here, the game asks before replacing it.",
      "A save code is your whole game as text. Copy it into Notes or an email, or save it as a file, and load it on any device.",
      "Loading a save, or starting a new career, keeps the game you had as a backup, so you can switch back."
    ]))}
    ${sec("Tips", ul([
      "Check the matchup table before kickoff. Attack the other team's weakest unit. \"On paper\" says who the ratings favor, and by about how much.",
      "Read the halftime report. It shows each side's habits by down and distance and what beats them.",
      "During a game, the tabs along the bottom are Game, Play-by-play, Team stats, Box score (each player's stats), and Lineups and subs. Sim ahead, on the Game tab, plays one possession, the quarter or the half with your coach calling the plays, then tells you what happened and hands the game back. Sim to the end finishes the game the same way.",
      "With VoiceOver, each new screen starts at its heading or the play result. Swipe right to hear the rest."
    ]))}
    <button class="btn" data-a="help">${APP && APP.screen === "game" ? "Back to the game" : "Back"}</button>
    <p class="muted" style="font-size:14px;text-align:center">Friday to Sunday, version ${BUILD}</p>`;
}
// The extra point distance for a level's rules (from its two-point spot)
const xpDistFor = Rl => 100 - Rl.tryXp + Rl.fgAdd;

/* ---------- Drawing the screen ---------- */
const GAME_VIEWS = { drive: vDrive, close: vClose, fourth: vFourth, hcask: vHcAsk, call: vCall, result: vResult, pat: vPAT, trychoice: vTry, penalty: vPenalty, final: vFinal, halftime: vHalftime, los: vLOS, kickchoice: vKick, toss: vToss };
const SCREENS = { god: vGod, godres: vGodRes, cap: vCap, gm: vGM, trade: vTrade, dboard: vDBoard, dprospect: vDProspect, dfind: vDFind, draftroom: vDraftRoom, falist: vFAList, faplayer: vFAPlayer, home: vHome, exhibition: vExhibition, pick: vPick, season: byLevel(vSeason, vCSeason, vPSeason), week: byLevel(vWeek, vCWeek, vPWeek), standings: byLevel(vStandings, vCStandings, vPStandings),
  schedule: byLevel(vSchedule, vCSchedule, vPSchedule), bracket: byLevel(vBracket, vCPost, vPPost), top25: vCTop25, simming: vSimming, roster: vRoster, player: vPlayer, depth: vDepthEdit, practice: vPractice, install: vInstall, schemes: vSchemes, gameplan: vGamePlan, preport: vPReport, scout: vScout,
  newcoach: vNewCoach, coach: vCoach, summary: vSummary, saves: vSaves, offseason: byLevel(vOffseason, vCOffseason, vPOffseason), newyear: vNewYear, halls: vHalls,
  history: vHistory, program: vProgram, rbook: vRecordBook, ncsched: vNcSched, pickany: vPickAny,
  review: vReview, carousel: vCarousel, market: vMarket, joblook: vJobLook, turning: vTurning, fund: vFund, signing: vSigning, recruits: vRecruits, board: vBoard, prospect: vProspect, rfind: vFind, portal: vPortal, names: vNames,
  careers: vCareers, changelog: vChangelog, whatsnew: vWhatsNew, gbox: vGameBox, leaders: vLeaders, coaches: vCoaches, coachrec: vCoachRec, retired: vRetired, build: vBuild, picture: vPicture, polls: vPolls, awards: vAwards, news: vNews, alumni: vAlumni, hof: vHof, life: vLife, campus: vCampus, tips: vTips, unlock: vUnlock, share: vShare, settings: vSettings, moreapps: vMoreApps, staff: vStaff, duties: vDuties };
// Standings, the top 25, the playoff picture and the bracket (APP.subBack: where they were opened from)
const SUB_SCREENS = ["standings", "top25", "picture", "bracket", "polls", "awards"];
// The program's screens: the head coach's, so a coordinator never lands on one
const PROGRAM_SCREENS = new Set(["fund", "halls", "board", "prospect", "rfind", "portal", "cap", "gm", "trade", "dboard", "dprospect", "dfind", "draftroom", "falist", "faplayer", "staff", "duties"]);
function currentView() {
  if (helpOpen) return vHelp;
  if (PROGRAM_SCREENS.has(APP.screen) && SEASON && SEASON.myId && coordRole()) APP.screen = "season";
  // The week ahead is over once the offseason starts: any way back to it goes to the offseason's own step
  if (APP.screen === "season" && SEASON && SEASON.myId && SEASON.phase === "offseason") APP.screen = offseasonScreen();
  // College and the pros, without the unlock (unlock.js)
  if (viewLocked()) return vUnlock;
  if (APP.screen === "game" && S && S.teams) return GTAB_VIEWS[curGTab()] || GAME_VIEWS[S.phase] || vHome;
  return SCREENS[APP.screen] || vHome;
}
function render() {
  if (typeof document === "undefined") return;
  const app = document.getElementById("app");
  const view = currentView();
  if (newsFrom != null && APP.screen !== "whatsnew") { seenNews(); save(); }
  // The tab bar (Milestone 12, ui_tabs.js): which tab this screen is in, before it draws
  noteTab();
  const on = !Sound.muted();
  const icon = on
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  const homeBtn = APP.screen !== "home" && APP.screen !== "simming" && !helpOpen ? `<button class="soundbtn" data-a="gohome">Main menu</button>` : "";
  const top = `<div class="topbar">${homeBtn}<button class="soundbtn" data-a="help" aria-expanded="${helpOpen}">${helpOpen ? "Close How to play" : "How to play"}</button><button class="soundbtn" data-a="mute" aria-pressed="${on}">${icon}Sound ${on ? "on" : "off"}</button></div>`;
  const key = screenKey(view), prev = focusSig(app);
  const warn = saveTrouble() ? `<section class="panel savewarn"><h2 class="h2small">Your game isn't saving</h2><p>This device couldn't save your game, so leaving or reloading the page would lose what you've done since the last save that worked. Make a save code or a cloud save now.</p><button class="btn" data-a="saves">Cloud saves and save codes</button></section>` : "";
  const locked = view === vUnlock;
  const onGame = !locked && APP.screen === "game" && !helpOpen && S && S.teams && curGTab() === "game";
  app.innerHTML = top + warn + (onGame ? keyPanel() + drivePanel() : "") + view() + (onGame ? vExtras() : "") + (locked ? "" : tabsOn() ? tabBar() : gameTabsOn() ? gameTabBar() : "");
  paintAccent();
  // (the iPhone app never stays zoomed in: index.html)
  if (typeof window !== "undefined" && window.__unzoom) window.__unzoom();
  placeFocus(app, key, prev);
}

/* ---------- Screen reader support ---------- */
// Every tap redraws the screen. A redraw that stays on the same screen (picking a play, toggling a
// setting) puts focus back on the same control. A redraw that lands on a new screen moves focus to
// that screen's heading or main block, so VoiceOver starts reading the new screen from the top.
let lastKey = null, srTimer = null;
function screenKey(view) {
  const g = APP.screen === "game" && S ? [S.phase, S.side, S.playId || 0, S.toss ? S.toss.step : "", S.pen ? S.pen.code : "", S.twoPt ? 1 : 0, S.locked ? 1 : 0] : [];
  // The season's week and phase, except while a sim is running (its progress shouldn't move focus)
  const sea = SEASON && APP.screen !== "simming" ? [SEASON.seed, SEASON.week, SEASON.phase, APP.weekView || ""] : [];
  return [view.name, APP.screen, APP.view ? APP.view.ctx : "", APP.view ? APP.view.team : "", APP.view ? APP.view.player : "", APP.view ? APP.view.edit : "", APP.ex ? APP.ex.seed : ""].concat(g, sea).join("|");
}
function focusSig(app) {
  const el = document.activeElement;
  if (!el || el === document.body || !app.contains(el)) return null;
  if (el.id) return { id: el.id };
  const b = el.closest("[data-a]");
  return b ? { a: b.dataset.a, v: b.dataset.v, t: b.dataset.t, c: b.dataset.c, k: b.dataset.k } : null;
}
// An action can name the control that should have focus after the redraw (focusNext)
let focusNext = null;
function placeFocus(app, key, prev) {
  const changed = lastKey !== null && key !== lastKey;
  lastKey = key;
  let el = null;
  if (focusNext && focusNext.id) { const f = document.getElementById(focusNext.id); focusNext = null; if (f) { try { f.focus({ preventScroll: false }); } catch (e) {} return; } }
  if (focusNext) { prev = focusNext; focusNext = null; if (changed) { const f = [...app.querySelectorAll("[data-a]")].find(b => b.dataset.a === prev.a && b.dataset.v === prev.v); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} return; } } }
  if (!changed) {
    if (!prev) return;
    if (prev.id) el = document.getElementById(prev.id);
    else el = [...app.querySelectorAll("[data-a]")].find(b => b.dataset.a === prev.a && b.dataset.v === prev.v && b.dataset.t === prev.t && b.dataset.c === prev.c && b.dataset.k === prev.k);
    if (!el || el.disabled) el = app.querySelector("[data-focus]");
  } else {
    el = app.querySelector("[data-focus]") || app.querySelector("h1, h2");
    if (el && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  }
  if (el) try { el.focus({ preventScroll: true }); } catch (e) {}
}
// Speak a short message without moving focus (a timeout, a toggle)
function announce(text) {
  if (typeof document === "undefined" || !text) return;
  const sr = document.getElementById("sr"); if (!sr) return;
  sr.textContent = "";
  clearTimeout(srTimer);
  srTimer = setTimeout(() => { sr.textContent = text; }, 80);
}
const scrollTop = () => { if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0); };

/* ---------- Events ---------- */
function preSnap(a) {
  const pre = S && S.teams ? { teams: true, snap: S.snap, quarter: S.quarter, phase: S.phase, scores: [S.teams[0].score, S.teams[1].score], lastId: S.last && S.last.id } : { phase: S && S.phase };
  if (a === "pen" && S && S.pen && S.pen.pre) pre.scores = S.pen.pre.scores.slice();
  return pre;
}
// Some buttons need a second tap within a few seconds (ending a game, simming a season, starting
// over). confirming names the button waiting for its second tap; any other tap calls it off.
let confirming = null, confirmTimer = null, priorConfirm = null;
function confirmed(flag) {
  clearTimeout(confirmTimer);
  if (priorConfirm === flag) return true;
  confirming = flag;
  confirmTimer = setTimeout(() => { if (confirming === flag) { confirming = null; render(); } }, 3500);
  return false;
}
// The roster screens for a season school. From the week ahead, the other button shows this week's
// opponent.
function seasonRoster(id) {
  const gm = SEASON.myId && APP.screen === "season" ? myGameIn(SEASON.week) : null;
  const pair = gm && !played(gm) ? [SEASON.myId, opponentIn(gm, SEASON.myId)] : [id];
  APP.view = { ctx: "season", team: id, pair, back: APP.screen };
  APP.screen = "roster";
}
// The screen for the season as it stands
const seasonScreen = () => !SEASON ? "home" : SEASON.phase === "pick" ? "pick" : SEASON.phase === "offseason" ? offseasonScreen() : "season";
// The offseason program waits for the job market to close
const marketClosed = () => !SEASON.market || SEASON.market.done;
// A button that hits an error says so, instead of doing nothing: what went wrong, and where, to send
// to the developer.
function tapAct(a, ds) {
  try { act(a, ds); } catch (e) { actFailed(a, e); }
}
function actFailed(a, e, lead) {
  if (typeof console !== "undefined") console.error(e);
  const at = String((e && e.stack) || "").split("\n").map(l => (l.match(/js\/([a-z_]+\.js)[^:]*:(\d+)/) || [])).find(m => m[1]);
  const what = `${(e && e.message) || e} (button ${a}${at ? `, ${at[1]} line ${at[2]}` : ""})`;
  try { render(); } catch (e2) { /* keep what's on screen */ }
  const app = typeof document !== "undefined" && document.getElementById("app");
  if (!app) return;
  const old = document.getElementById("acterr"); if (old) old.remove();
  const p = document.createElement("p");
  p.id = "acterr"; p.className = "banner"; p.tabIndex = -1;
  p.textContent = `${lead || "That button hit an error and couldn't finish."} Please send this to the developer: ${what}`;
  app.prepend(p);
  try { p.focus(); } catch (e3) { /* fine */ }
}
function act(a, ds) {
  ds = ds || {};
  const pre = preSnap(a);
  if (a !== "pcans") pcLast = null;
  if (a === "mute") { Sound.toggle(); render(); return; }
  // The help screen sits on top of whatever is going on; it never touches the game itself
  if (a === "help") { helpOpen = !helpOpen; render(); scrollTop(); return; }
  // Nothing else while a season sim is running
  if (simJob) return;
  priorConfirm = confirming; confirming = null;
  const inGame = APP.screen === "game" && S && S.teams;
  // A step into college or the pros that needs the unlock (unlock.js)
  if (unlockStops(a, ds)) { save(); render(); return; }
  // The Schedule tab's screens go back to where they were opened from (the schedule, the week ahead)
  if (SUB_SCREENS.includes(a) && !SUB_SCREENS.includes(APP.screen)) APP.subBack = APP.screen;
  switch (a) {
    // The main menu and the exhibition
    case "gohome": APP.screen = "home"; scrollTop(); break;
    case "exhibition": APP.screen = "exhibition"; scrollTop(); break;
    case "exrole": if (ds.v === "" || COORD_ROLES[ds.v]) { APP.ex.role = ds.v; announce(ds.v ? `${COORD_ROLES[ds.v]}. ${EX_ROLE_DESC[ds.v]}` : "Head coach. Every call is yours."); } break;
    case "you": { const ex = APP.ex; ex.you = ds.v === "watch" ? "watch" : +ds.v; if (ex.you !== "watch") ex.styles = { off: ex.schools[ex.you].off, def: ex.schools[ex.you].def }; break; }
    case "ostyle": case "dstyle": {
      const ids = a === "ostyle" ? OFF_STYLE_IDS : DEF_STYLE_IDS, k = a === "ostyle" ? "off" : "def";
      if (!ids.includes(ds.v)) break;
      if (APP.screen === "newcoach") (APP.coachDraft = APP.coachDraft || newDraft())[k] = ds.v;
      // Your schemes are your coach's: they go with him to the next job. Changing one shelves the old
      // scheme's plays at half, so it takes a second tap (Milestone 7).
      // (a coordinator changes his own side's only, and his style is his coach's, not the head coach's)
      else if (["season", "schemes"].includes(APP.screen) && SEASON && SEASON.myId) {
        const me = mySchool(), role = coordRole(), side = k === "off" ? "off" : "def";
        if (role && (role === "oc") !== (k === "off")) break;
        if (!styleAt(ds.v, schoolLvl(me)) || me[k] === ds.v) break;
        const key = `${a}:${ds.v}`, name = (k === "off" ? OFF_STYLES : DEF_STYLES)[ds.v].name;
        if (priorConfirm !== key) { confirming = key; announce(switchWarn(me, side, ds.v)); break; }
        switchScheme(me, side, ds.v);
        (role ? CAREER.coach : me.coach)[k + "_style"] = ds.v;
        announce(`You run the ${name} ${side === "off" ? "offense" : "defense"} now. ${installLine(me, side)}`);
      }
      else if (APP.ex && styleAt(ds.v, exLevel())) APP.ex.styles[k] = ds.v;
      break;
    }
    // The game plan (Milestone 8)
    case "gameplan": if (SEASON && SEASON.myId && !inCamp()) { APP.planBack = APP.screen; APP.screen = "gameplan"; scrollTop(); } break;
    case "gpick": if (APP.screen === "gameplan" && ["off", "def"].includes(ds.s)) {
      const p = myPlan(), list = p[ds.s], i = list.indexOf(ds.v), role = coordRole();
      if (role && (role === "oc") !== (ds.s === "off")) break;
      if (!planIds(mySchool(), ds.s, schoolLvl(mySchool())).includes(ds.v)) break;
      if (i >= 0) { list.splice(i, 1); announce(`${playName(ds.v)} off the game plan.`); }
      else if (list.length >= GP_MAX) announce(`${GP_MAX} already. Take one off first.`);
      else { list.push(ds.v); announce(`${playName(ds.v)} featured, ${ordWord(list.length - 1)}.`); }
      break;
    }
    case "glean": if (APP.screen === "gameplan" && GP_LEANS[ds.s] && GP_LEANS[ds.s].some(x => x[0] === ds.v) && ["s", "m", "l"].includes(ds.b)) { myPlan().lean[ds.s][ds.b] = ds.v; } break;
    case "gpswap": if (inGame && S.phase === "halftime") { const t = [0, 1].find(i => !S.teams[i].cpu && S.teams[i].gp); if (t != null && ["off", "def"].includes(ds.s)) { const m = planSwap(t, ds.s, ds.v); if (m) announce(m); } } break;
    case "schemes": if (SEASON && SEASON.myId) { APP.schemesBack = APP.screen; APP.screen = "schemes"; scrollTop(); } break;
    // A new matchup drops an exhibition game, never your season game
    case "newmatch": newExhibition(APP.ex && APP.ex.level); if (S && !S.season) S = null; APP.screen = "exhibition"; scrollTop(); break;
    case "exlevel": if (EX_LEVELS[ds.v] && ds.v !== exLevel()) { newExhibition(ds.v); if (S && !S.season && S.phase === "final") S = null; announce(EX_LEVELS[ds.v].say); } break;
    case "kickoff": if (!liveSeasonGame()) { startExhibition(); scrollTop(); } break;
    case "rematch": if (S && !S.season) { startExhibition(); scrollTop(); } break;
    case "resume": if (S && S.teams) APP.screen = "game"; scrollTop(); break;
    // The season
    // Your career: creating your coach, then a job
    case "career": case "season":
      if (!CAREER || !SEASON) { if (!APP.coachDraft) APP.coachDraft = newDraft(); draftErr = false; APP.screen = "newcoach"; }
      else if (CAREER.wait) APP.screen = APP.coachDraft ? "newcoach" : "retired";
      else APP.screen = seasonScreen();
      scrollTop(); break;
    case "cbg": if (BACKGROUNDS[ds.v] && APP.coachDraft) { APP.coachDraft.bg = ds.v; announce(`${BACKGROUNDS[ds.v].name}: ${raisedLine(makeCoach("", "", ds.v))}.`); } break;
    case "makecoach": if (!lgBusy && makeCoachNow()) { APP.screen = APP.pickAny ? "pickany" : "pick"; APP.pickAny = false; scrollTop(); } break;
    case "cstart": if (APP.coachDraft && (ds.v === "climb" || ds.v === "any")) { APP.coachDraft.start = ds.v; announce(ds.v === "any" ? "Anywhere: you'll pick any high school, college program or pro team." : "The full climb, from a 1A school."); } break;
    case "coach": if (CAREER && CAREER.wait) { APP.screen = "retired"; scrollTop(); } else if (CAREER) { if (APP.screen !== "coach") APP.coachBack = APP.screen; APP.screen = "coach"; scrollTop(); } break;
    // Spending XP: a rating point, or a perk. Focus stays on the button; the result is read out.
    case "xprate": if (CAREER) announce(raiseRating(ds.v).say); break;
    case "perk": if (CAREER) announce(learnPerk(ds.v).say); break;
    case "summary": if (SEASON && ["over", "offseason"].includes(SEASON.phase) && SEASON.myId && !movedSchools()) { recordCareerSeason(); APP.screen = "summary"; scrollTop(); } break;
    // Preseason camp: on to the next week, or the rest of camp at once (with a report on all of it)
    case "campnext":
      if (!inCamp()) break;
      if (!campNext() && cutWait()) { announce(`Cutdown day: you're ${onActive(mySchool()).length - PRO_ACTIVE} over ${PRO_ACTIVE}. Release players or move them to the practice squad, or let your staff do it.`); break; }
      APP.reportView = null; APP.screen = "season";
      if (!inCamp()) announce("Camp is over. Week 1 is next.");
      scrollTop(); break;
    case "campsim":
      if (!inCamp() || !confirmed("campsim")) break;
      SEASON.campReport = mergeReports(simCamp()); APP.reportView = SEASON.campReport ? "camp" : null; APP.screen = SEASON.campReport ? "preport" : "season"; scrollTop(); break;
    // The offseason, then the next season
    case "offseason":
      if (!SEASON || SEASON.phase !== "over" || !SEASON.myId) break;
      // The athletic director's review, the coaching changes and the job market come first
      recordCareerSeason(); yearEndReview(); SEASON.phase = "offseason"; marketMsg = ""; resetJobFilters(); APP.screen = offseasonScreen(); scrollTop();
      // Apple's rating prompt, after a first season or a title (share.js)
      rateAfterSeason(); break;
    case "nextyear":
      if (!SEASON || SEASON.phase !== "offseason" || !marketClosed()) break;
      if (S && S.season) S = null;
      runNextYear(); scrollTop(); break;
    case "newyear": if (SEASON && SEASON.yearReport) { APP.screen = "newyear"; scrollTop(); } break;
    // The offseason program: the summer plan, and pitching athletes in the hallways
    case "summer": {
      const v = +ds.v;
      if (!SEASON || SEASON.phase !== "offseason" || !marketClosed() || leavingSchool() || !SUMMER_NAMES[ds.t] || !(v >= 0 && v <= 3)) break;
      (SEASON.summer = SEASON.summer || newSummer())[ds.t] = v;
      announce(`${SUMMER_NAMES[ds.t]}: ${INTENSITY[v].toLowerCase()}, ${weeksText(summerWeeks(SEASON.summer)[ds.t])}.`); break;
    }
    case "halls": if (SEASON && SEASON.phase === "offseason" && marketClosed() && !leavingSchool()) { APP.screen = "halls"; scrollTop(); } break;
    case "pitch": {
      if (!SEASON || SEASON.phase !== "offseason" || !marketClosed() || leavingSchool()) break;
      const H = hallsNow(), p = H.players.find(x => x.id === ds.v);
      if (!p) break;
      const before = H.said[p.id], r = before ? "" : pitch(ds.v), left = `${plural(pitchesLeft(), "pitch", "pitches")} left.`;
      announce(before ? `${p.first} ${p.last} already said ${before}.` : r === "yes" ? `${p.first} ${p.last} said yes: coming out for football next season. ${left}` : r === "no" ? `${p.first} ${p.last} said no. ${left}` : "No pitches left. More summer time for hallway recruiting brings more.");
      break;
    }
    case "newcareer":
      if (!confirmed("newcareer")) break;
      keepBackup();
      if (S && S.season) S = null;
      CAREER = null; SEASON = null; OTHER = null; THIRD = null; APP.coachDraft = newDraft(); draftErr = false; APP.cloud = null;
      keepNames();
      APP.screen = "newcoach"; scrollTop(); break;
    case "takejob": if (pickSchool(ds.v)) { APP.screen = "season"; scrollTop(); } break;
    // Key moments: practice, then the computer calls the game until it's close late (ai.js)
    case "keygame": {
      if (!SEASON || !SEASON.myId) break;
      if (isMyGame() && S.phase !== "final") { APP.screen = "game"; scrollTop(); break; }
      if (liveExhibition()) { if (!confirmed(a)) break; S = null; }
      if (!startMyGame()) break;
      simToMoment();
      APP.screen = "game"; focusNext = { id: "keymoment" }; scrollTop(); break;
    }
    case "playgame": case "simgame": {
      if (!SEASON || !SEASON.myId) break;
      if (isMyGame() && S.phase !== "final") { APP.screen = "game"; scrollTop(); break; }
      // Your season game takes the place of an exhibition game in progress, after a second tap
      if (liveExhibition()) { if (!confirmed(a)) break; S = null; }
      // Playing the game: the week's practice first, and its report, with the kickoff right there
      if (a === "playgame" && !practiced()) { holdPractice(); APP.reportNext = "kickoff"; APP.screen = "preport"; scrollTop(); break; }
      if (a === "playgame") { if (startMyGame()) APP.screen = "game"; }
      else if (simMyGame()) { const n = finishWeek(); if (n) { APP.weekView = n; APP.weekFrom = "season"; APP.screen = "week"; } }
      scrollTop(); break;
    }
    // Practice
    case "practice": APP.screen = "practice"; scrollTop(); break;
    case "parea": case "pmore": case "pless": {
      if (!AREA_NAMES[ds.t]) break;
      // (conditioning and recovery are the head coach's, on a coordinator's team)
      if (coordRole() && (ds.t === "cond" || ds.t === "rec")) break;
      const areas = SEASON.plan.areas, cur = areas[ds.t] || 0, room = planRoom(), nm = AREA_NAMES[ds.t];
      const v = a === "pmore" ? cur + 1 : a === "pless" ? cur - 1 : +ds.v;
      if (!(v >= 0) || v !== Math.floor(v)) { announce(`${nm} is already at none.`); break; }
      if (v - cur > room) { announce(`All ${PRACTICE_BLOCKS - planFixed()} of your blocks are set. Take one from another area first.`); break; }
      areas[ds.t] = v;
      announce(`${nm}: ${blocksText(v)}. ${planFreeText()}`); break;
    }
    case "pcontact": if (CONTACT[ds.v] && !coordRole()) { SEASON.plan.contact = ds.v; announce(`${CONTACT[ds.v].name}.`); } break;
    case "ppreset": if (PRESETS[ds.v] && !coordRole()) { SEASON.plan.areas = clone(PRESETS[ds.v].areas); SEASON.plan.contact = PRESETS[ds.v].contact; announce(`${PRESETS[ds.v].name} plan, in ${CONTACT[SEASON.plan.contact].name.toLowerCase()}.`); } break;
    case "install": APP.screen = "install"; scrollTop(); break;
    case "pfocus": {
      const f = SEASON.plan.focus || (SEASON.plan.focus = []), i = f.indexOf(ds.v);
      if (!bookIds(mySchool()).includes(ds.v) || (coordRole() && !coordPlay(coordRole(), ds.v))) break;
      if (i >= 0) { f.splice(i, 1); announce(`${playName(ds.v)} off the install focus.`); }
      else if (f.length >= 3) announce("Three plays already. Take one off first.");
      else { f.push(ds.v); announce(`${playName(ds.v)} added to the install focus.`); }
      break;
    }
    case "hold": if (SEASON && SEASON.myId && !practiced()) { holdPractice(); APP.reportNext = null; APP.screen = "preport"; scrollTop(); } break;
    case "preport": if (SEASON && SEASON.practice) { APP.reportNext = null; APP.reportView = null; APP.screen = "preport"; scrollTop(); } break;
    case "scout": if (SEASON && SEASON.practice && SEASON.practice.film) { APP.scoutBack = APP.screen; APP.screen = "scout"; scrollTop(); } break;
    case "weekdone": {
      recordMyGame();
      const n = S && S.season && S.season.seed === SEASON.seed ? S.season.week : SEASON.week;
      if (n === SEASON.week) { const gm = myGameIn(n); if (gm && !played(gm)) break; finishWeek(); }
      APP.weekView = n; APP.weekFrom = "season"; APP.screen = "week"; scrollTop(); break;
    }
    case "simweek": { const gm = myGameIn(SEASON.week); if (gm && !played(gm)) break; const n = finishWeek(); if (n) { APP.weekView = n; APP.weekFrom = "season"; APP.screen = "week"; } scrollTop(); break; }
    case "simseason":
      if (liveSeasonGame() || !confirmed("simseason")) break;
      runSeasonSim(inPros() ? (ds.v === "playoffs" ? PRO_REG + 1 : PRO_LAST + 1) : SEASON.lvl === "col" ? (ds.v === "playoffs" ? COL_TITLE_WEEK + 1 : COL_LAST + 1) : ds.v === "playoffs" ? REGULAR_WEEKS + 1 : LAST_WEEK + 1); scrollTop(); break;
    case "week": if (+ds.v >= 1 && +ds.v < SEASON.week) { APP.weekFrom = APP.screen; APP.weekView = +ds.v; APP.screen = "week"; scrollTop(); } break;
    case "standings": case "schedule": APP.screen = a; scrollTop(); break;
    // (the cap screen's players open on your roster)
    case "cap": if (inPros() && SEASON.myId) { const from = APP.screen; seasonRoster(SEASON.myId); APP.view.back = from === "roster" ? (APP.view.back || "season") : from; APP.screen = "cap"; scrollTop(); } break;
    case "bracket": if (SEASON && (SEASON.bracket || SEASON.post)) { APP.topDiv = null; APP.screen = a; scrollTop(); } break;
    case "boxscore": if (S && S.teams) { APP.screen = "game"; S.gtab = "box"; scrollTop(); } break;
    case "sroster": if (SEASON && SEASON.schools[ds.t]) { seasonRoster(ds.t); scrollTop(); } break;
    // Roster screens
    case "roster": APP.view = { ctx: APP.screen === "game" ? "game" : "ex", team: ds.t != null ? +ds.t || 0 : Math.max(0, myGameTeam()), back: APP.screen }; APP.screen = "roster"; scrollTop(); break;
    case "lineup": APP.view = { ctx: "game", team: Math.max(0, myGameTeam()), back: "game" }; APP.screen = "roster"; scrollTop(); break;
    case "rteam": APP.view.team = viewCtx() === "season" ? ds.t : +ds.t || 0; scrollTop(); break;
    case "player": APP.view.player = ds.v; APP.screen = "player"; scrollTop(); break;
    case "back": {
      const fromTab = tabsOn() ? curTab() : "";
      if (APP.screen === "player" || APP.screen === "depth") APP.screen = "roster";
      else if (APP.screen === "install") APP.screen = "practice";
      else if (APP.screen === "staff") APP.screen = SCREENS[APP.staffBack] && !["staff", "duties"].includes(APP.staffBack) ? APP.staffBack : seasonScreen();
      else if (APP.screen === "gameplan") APP.screen = SCREENS[APP.planBack] && APP.planBack !== "gameplan" ? APP.planBack : seasonScreen();
      else if (APP.screen === "schemes") APP.screen = SCREENS[APP.schemesBack] && APP.schemesBack !== "schemes" ? APP.schemesBack : seasonScreen();
      else if (APP.screen === "scout" && ["game", "preport"].includes(APP.scoutBack)) APP.screen = APP.scoutBack === "game" && !(S && S.teams) ? "season" : APP.scoutBack;
      else if (APP.screen === "roster") { const b = APP.view && APP.view.back; APP.screen = b === "game" && !(S && S.teams) ? "home" : b || "home"; }
      else if (APP.screen === "week" && APP.weekFrom === "schedule") APP.screen = "schedule";
      else if (APP.screen === "coach") APP.screen = SCREENS[APP.coachBack] && APP.coachBack !== "coach" ? APP.coachBack : "home";
      else if (APP.screen === "halls" || APP.screen === "fund") APP.screen = "offseason";
      else if (APP.screen === "recruits") APP.screen = SCREENS[APP.recruitBack] && APP.recruitBack !== "recruits" ? APP.recruitBack : seasonScreen();
      else if (APP.screen === "joblook") APP.screen = seasonScreen();
      else if (APP.screen === "prospect") APP.screen = APP.prospectBack === "rfind" ? "rfind" : "board";
      else if (APP.screen === "rfind") APP.screen = "board";
      else if (APP.screen === "portal") APP.screen = "offseason";
      else if (APP.screen === "dprospect") APP.screen = ["dboard", "dfind", "draftroom"].includes(APP.dproBack) ? APP.dproBack : "dboard";
      else if (APP.screen === "dfind") APP.screen = ["dboard", "draftroom"].includes(APP.dfindBack) ? APP.dfindBack : "dboard";
      else if (APP.screen === "dboard") APP.screen = SCREENS[APP.dBack] && !["dboard", "dprospect", "dfind"].includes(APP.dBack) ? APP.dBack : seasonScreen();
      else if (APP.screen === "draftroom" || APP.screen === "falist") APP.screen = "offseason";
      else if (APP.screen === "faplayer") APP.screen = "falist";
      else if (APP.screen === "trade") APP.screen = SCREENS[APP.trBack] && APP.trBack !== "trade" ? APP.trBack : seasonScreen();
      else if (APP.screen === "gm") APP.screen = SCREENS[APP.gmBack] && APP.gmBack !== "gm" ? APP.gmBack : seasonScreen();
      else if (APP.screen === "names") { if (nmPresDirty) { nmPresDirty = false; refreshExpect(); } APP.screen = SCREENS[APP.namesBack] && APP.namesBack !== "names" ? APP.namesBack : "home"; }
      else if (["history", "program", "rbook"].includes(APP.screen)) APP.screen = histBackTo();
      else if (SUB_SCREENS.includes(APP.screen) && SCREENS[APP.subBack] && !SUB_SCREENS.includes(APP.subBack) && APP.subBack !== "home") APP.screen = APP.subBack;
      // God mode's screens (ui_god.js)
      else if (APP.screen === "god") APP.screen = SCREENS[APP.godBack] && !["god", "godres", "roster", "player"].includes(APP.godBack) ? APP.godBack : "home";
      else if (APP.screen === "godres") APP.screen = SCREENS[APP.godResBack] && APP.godResBack !== "godres" ? APP.godResBack : "god";
      else if (APP.screen === "ncsched") APP.screen = SCREENS[APP.ncBack] && APP.ncBack !== "ncsched" ? APP.ncBack : seasonScreen();
      else if (APP.screen === "gbox") { const b = APP.gboxBack || {}; APP.screen = SCREENS[b.s] && b.s !== "gbox" ? b.s : seasonScreen(); if (b.v) APP.view = b.v; }
      else if (APP.screen === "leaders") APP.screen = SCREENS[APP.leadBack] && APP.leadBack !== "leaders" ? APP.leadBack : "schedule";
      else if (APP.screen === "tips") APP.screen = SCREENS[APP.tipsBack] && APP.tipsBack !== "tips" ? APP.tipsBack : "home";
      else if (APP.screen === "share" || APP.screen === "settings" || APP.screen === "moreapps") APP.screen = extraBack(APP.screen + "Back");
      else if (APP.screen === "changelog") APP.screen = SCREENS[APP.clBack] && APP.clBack !== "changelog" ? APP.clBack : "home";
      else if (APP.screen === "careers") APP.screen = SCREENS[APP.lgBack] && APP.lgBack !== "careers" ? APP.lgBack : "home";
      else if (APP.screen === "coachrec") APP.screen = "coaches";
      else if (APP.screen === "coaches") APP.screen = SCREENS[APP.coachesBack] && !["coaches", "coachrec"].includes(APP.coachesBack) ? APP.coachesBack : "home";
      else if (APP.screen === "board") APP.screen = ["season", "week"].includes(APP.boardBack) ? APP.boardBack : seasonScreen();
      else APP.screen = seasonScreen();
      APP.reportView = null;
      // Back out of a tab into another: the tab you left starts at its first screen next time
      if (fromTab && APP.tabs && tabsOn() && curTab() !== fromTab) delete APP.tabs[fromTab];
      scrollTop(); break;
    }
    // The depth chart
    case "dmode": if (ds.v === "next" || ds.v === "always") depthHome().depthMode = ds.v; break;
    case "dnextoff": depthHome().nextDepth = null; announce("Next-game changes dropped."); break;
    case "rot": {
      if (!ROTATION[ds.v] || !canEdit(APP.view.team) || viewRole(APP.view.team)) break;
      if (inGameView()) { S.teams[APP.view.team].rot = ds.v; } else depthHome().rot = ds.v;
      announce(`Rotation: ${ROTATION[ds.v].name}.`); break;
    }
    case "dreset": if (canEdit(APP.view.team) && !viewRole(APP.view.team)) { resetDepth(APP.view.team); announce("The depth chart is back to automatic."); } break;
    case "dedit": if (canEditPos(APP.view.team, ds.v)) { APP.view.edit = ds.v; APP.view.sel = null; APP.screen = "depth"; scrollTop(); } break;
    case "dsel": APP.view.sel = APP.view.sel === ds.v ? null : ds.v; break;
    case "dmove": {
      if (!canEditPos(APP.view.team, APP.view.edit)) break;
      const said = depthMove(APP.view.team, APP.view.edit, ds.t, ds.v);
      if (said) announce(said);
      focusNext = { a: "dsel", v: ds.t };
      break;
    }
    // One position back to how the staff would set it (Milestone 12)
    case "dauto": if (APP.screen === "depth" && canEditPos(APP.view.team, APP.view.edit)) { const pos = APP.view.edit, d = clone(depthTeam(APP.view.team).depth); d[pos] = autoDepth(depthTeam(APP.view.team))[pos] || []; setDepth(APP.view.team, d); APP.view.sel = null; announce(`${slotGroup(pos)} set automatically.`); } break;
    case "ddone": focusNext = { a: "dedit", v: APP.view.edit }; APP.screen = "roster"; break;
    // The game
    case "audpick": if (inGame && S.phase === "los") S.audSel = S.audSel === ds.v ? null : ds.v; break;
    case "audible": if (inGame && S.phase === "los") { audible(S.audSel); scrollTop(); } break;
    case "snap": if (inGame && S.phase === "los") { audible(null); scrollTop(); } break;
    case "pick": if (inGame && S.phase === "call") { S.sel = ds.v; S.selPunt = ds.v === "punt" ? (PUNT_KINDS[ds.k] ? ds.k : "normal") : null; } break;
    case "disg": if (inGame && S.phase === "call" && S.side === "def") S.disgOn = ds.v === "1"; break;
    case "dlook": if (inGame && S.phase === "call" && S.side === "def" && LOOKS[ds.v]) S.disgSel = S.disgSel === ds.v ? null : ds.v; break;
    case "side": if (inGame && S.phase === "call" && S.side === "off" && sideOn(S.sel)) S.selSide = !S.selSide; break;
    case "pkg": {
      if (!inGame || S.phase !== "call") break;
      const isOff = S.side === "off";
      if (!pkgChoices(isOff).includes(ds.v)) break;
      S.pkgSel = ds.v;
      if (isOff && S.sel && !offCallsFor(ds.v).includes(S.sel)) { S.sel = null; S.selSide = false; }
      break;
    }
    case "cflt": if (inGame && S.phase === "call" && CALL_FLTS[S.side] && CALL_FLTS[S.side].some(x => x[0] === ds.v)) S.callFlt = Object.assign({}, S.callFlt, { [S.side]: ds.v }); break;
    case "pdesc": togglePlayDesc(); break;
    case "audtoggle": if (inGame) { setAudibles(!audiblesOn(), true); const next = S.phase === "los" ? " Starts with the next snap." : ""; announce(`Audibles and disguises ${audPref ? "on" : "off"} for both teams.${next}`); } break;
    case "exaud": setAudibles(ds.v === "1", false); announce(audPref ? "Audibles on." : "Audibles off."); break;
    case "lock": if (inGame && S.phase === "call") { lock(); scrollTop(); } break;
    case "cont": if (inGame && S.phase === "result") { cont(); scrollTop(); } break;
    // A coordinator and his head coach: asking to go for it, and how the other side's plays are told
    case "askgo": if (inGame && S.phase === "hcask") { announce(askGo()); scrollTop(); } break;
    case "asklet": if (inGame && S.phase === "hcask") { askPass(); scrollTop(); } break;
    case "everyplay": if (inGame && coordTeam() >= 0) { S.everyPlay = !S.everyPlay; APP.everyPlay = S.everyPlay; announce(S.everyPlay ? "Every play: the other side's plays are shown one at a time." : "Drive summaries: the other side's plays are read as one summary."); } break;
    case "pat": if (inGame && S.phase === "pat") { doPAT(ds.v); scrollTop(); } break;
    case "kick": if (inGame && S.phase === "kickchoice") { doKickChoice(ds.v); scrollTop(); } break;
    case "onside": {
      const c = inGame && S.kickChoice;
      if (c && S.phase === "result" && c.later && youDecide(c.team)) { c.onside = !c.onside; announce(c.onside ? "Onside kick called." : "Onside kick called off. Kicking deep."); }
      break;
    }
    case "toss": if (inGame && S.phase === "toss" && S.toss) { if (S.toss.step === "call") tossCall(ds.v); else tossChoose(ds.v); tossNext(); scrollTop(); } break;
    case "try": { const c = inGame && S.tryChoice; if (!c || S.phase !== "trychoice") break; S.tryChoice = null; S.patTeam = c.team; if (ds.v === "two") startTwo(c.spot); else doPAT("kick", xpDist(c.spot)); scrollTop(); break; }
    case "pen": if (inGame && S.phase === "penalty") { choosePenalty(ds.v === "1"); scrollTop(); } break;
    case "half": if (inGame && S.phase === "halftime") { S.hready = null; startPlay(); scrollTop(); } break;
    case "to": if (inGame && callTimeout(+ds.t)) announce(S.toNote); break;
    case "bleed": if (inGame && youClock(S.poss) && bleedTimeout(S.poss)) announce(S.toNote); break;
    case "spike": if (inGame && (S.spikeNext || spikeOK())) { S.spikeNext = !S.spikeNext; if (S.spikeNext) { S.noHuddle = false; S.burnClock = false; } announce(S.spikeNext ? "Spike set for the next snap." : "Spike cancelled."); } break;
    case "tempo": if (inGame && tempoLevel() && youCallOff(S.poss)) { S.tempo = S.tempo || [false, false]; S.tempo[S.poss] = !S.tempo[S.poss]; if (S.tempo[S.poss]) { S.burnClock = false; if (tempoAvailable() && !S.spikeNext) { S.noHuddle = true; S.tempoSnap = true; } } else if (S.tempoSnap) { S.noHuddle = false; S.tempoSnap = false; }
      announce(S.tempo[S.poss] ? "Up-tempo. Every snap that can go no huddle will, until you turn it off." : "Tempo off."); } break;
    case "nohuddle": if (inGame && nhAvailable()) { S.noHuddle = !S.noHuddle; if (S.noHuddle) { S.spikeNext = false; S.burnClock = false; } announce(S.noHuddle ? "Going no huddle." : "No huddle cancelled."); } break;
    case "burn": if (inGame && burnAvailable()) { S.burnClock = !S.burnClock; if (S.burnClock) { S.noHuddle = false; S.spikeNext = false; } announce(S.burnClock ? "Running the clock." : "No longer running the clock."); } break;
    case "sim": if (inGame && S.phase !== "final" && confirmed("sim")) { simToEnd(); scrollTop(); } break;
    case "simahead": if (inGame && S.phase !== "final") simOpen = !simOpen; break;
    case "simto": if (inGame && simAhead(ds.v)) { simOpen = false; scrollTop(); } break;
    case "shorten": if (inGame && shortenOK()) shortenOpen = !shortenOpen; break;
    case "shortento": if (inGame) { const msg = shortenGame(+ds.v); if (msg) { shortenOpen = false; S.banner = msg; focusNext = { a: "shorten" }; announce(msg); } } break;
    // A season game can't be thrown away: only an exhibition can end early
    case "end": if (inGame && !S.season && confirmed("end")) { S = null; APP.screen = "exhibition"; scrollTop(); } break;
    default: if (!unlockAct(a, ds) && !staffAct(a, ds) && !shareAct(a, ds) && !tipsAct(a, ds) && !tabsAct(a, ds) && !boxAct(a, ds) && !mediaAct(a, ds) && !scoutAct(a, ds) && !lifeAct(a, ds) && !godAct(a, ds) && !collegeAct(a, ds) && !proAct(a, ds) && !tradeAct(a, ds) && !draftAct(a, ds) && !faAct(a, ds) && !boardAct(a, ds) && !portalAct(a, ds) && !namesAct(a, ds) && !legacyAct(a, ds) && !histAct(a, ds) && !schedAct(a, ds) && !jobsAct(a, ds) && !moneyAct(a, ds) && !savesAct(a)) return;
  }
  // A new player's step into college takes the free season
  claimTrial();
  // Play-calling handed off or taken back: a screen waiting on the old arrangement moves on (engine.js)
  if (APP.screen === "game") settleDuty();
  // A coordinator's game runs on through the snaps that aren't his to call (ai.js)
  if (S && S.teams && APP.screen === "game" && coordRun()) scrollTop();
  // A season game that just ended goes in the books right away
  if (SEASON && isMyGame() && S.phase === "final") recordMyGame();
  save();
  render();
  if (S && APP.screen === "game") Sound.play(cuesFor(a, pre));
}

// The screens that make sense to come back to after closing the page
function startScreen() {
  // (closed on the What's new screen: it opens again if it's still unread, with the same place to go on to)
  if (APP.screen === "whatsnew") APP.screen = APP.newsBack && APP.newsBack !== "whatsnew" ? APP.newsBack : "home";
  const sc = APP.screen, season = !!(SEASON && SEASON.myId);
  if (sc === "game") return S && S.teams ? sc : "home";
  if (sc === "roster" || sc === "player" || sc === "depth") return APP.view && (APP.view.ctx !== "season" || SEASON) && (APP.view.ctx !== "game" || (S && S.teams)) ? sc : "home";
  if (sc === "cap" || sc === "gm" || sc === "trade") return season && inPros() ? sc : season ? "season" : "home";
  if (sc === "falist" || sc === "faplayer") return season && inPros() && SEASON.off && SEASON.off.stage === "fa" ? sc : season ? seasonScreen() : "home";
  if (["dboard", "dprospect", "dfind", "draftroom"].includes(sc)) return season && inPros() && SEASON.draft ? (sc === "draftroom" && SEASON.phase !== "offseason" ? "dboard" : sc) : season ? "season" : "home";
  if (sc === "pick") return SEASON && SEASON.phase === "pick" && CAREER && !CAREER.wait ? sc : "home";
  if (sc === "newcoach") return APP.coachDraft ? sc : "home";
  if (sc === "coach") return CAREER && !CAREER.wait ? sc : "home";
  if (sc === "careers" || sc === "changelog") return sc;
  if (sc === "unlock") return season ? seasonScreen() : "home";
  if (sc === "tips") return tipsOn() ? sc : "home";
  if (sc === "share") return shareMoment(APP.share) ? sc : "home";
  if (sc === "gbox") return SEASON && APP.gbox && findGame(SEASON, APP.gbox.wk, APP.gbox.h, APP.gbox.a) ? sc : SEASON ? seasonScreen() : "home";
  if (sc === "leaders") return SEASON && SEASON.myId ? sc : "home";
  if (sc === "history") return CAREER && SEASON ? sc : "home";
  if (sc === "program" || sc === "rbook") return APP.prog && findNamed(APP.prog) ? sc : CAREER && SEASON ? "history" : "home";
  if (sc === "ncsched") return ncOpen() ? sc : season ? seasonScreen() : "home";
  if (sc === "pickany") return SEASON && SEASON.phase === "pick" && CAREER && !CAREER.wait ? sc : "home";
  if (sc === "coaches" || sc === "coachrec") return CAREER ? "coaches" : "home";
  if (sc === "retired") return CAREER && CAREER.wait ? sc : "home";
  if (sc === "summary") return season && ["over", "offseason"].includes(SEASON.phase) && !movedSchools() ? sc : season ? seasonScreen() : "home";
  if (["offseason", "review", "carousel", "market", "signing"].includes(sc)) return season && SEASON.phase === "offseason" ? offseasonScreen() : season ? "season" : "home";
  if (sc === "joblook") return season && SEASON.phase === "offseason" && !marketClosed() && SEASON.review && SEASON.review.open.includes(APP.jobLook) ? sc : season ? seasonScreen() : "home";
  if (sc === "newyear") return season && SEASON.yearReport ? sc : season ? "season" : "home";
  if (sc === "halls" || sc === "fund") return season && SEASON.phase === "offseason" && marketClosed() ? sc : season ? seasonScreen() : "home";
  if (sc === "recruits") return season ? sc : "home";
  if (sc === "simming" || sc === "turning") return season ? seasonScreen() : "home";
  if (sc === "week") return season && APP.weekView && APP.weekView < SEASON.week ? sc : season ? "season" : "home";
  if (sc === "bracket") return season && (SEASON.bracket || SEASON.post) ? sc : season ? "season" : "home";
  if (sc === "preport") return season && (SEASON.practice || (APP.reportView === "camp" && SEASON.campReport)) ? sc : season ? "season" : "home";
  if (sc === "scout") return season && SEASON.practice && SEASON.practice.film ? sc : season ? "season" : "home";
  if (sc === "staff") return season && iRun() && SEASON.phase !== "pick" ? sc : season ? seasonScreen() : "home";
  if (sc === "duties") return season && iRun() && SEASON.phase !== "pick" ? (APP.dutyBack === "game" && S && S.teams ? "game" : sc) : season ? seasonScreen() : "home";
  if (sc === "practice" || sc === "install") return season ? sc : "home";
  if (sc === "schemes") return season && SEASON.myId ? sc : season ? seasonScreen() : "home";
  if (sc === "gameplan") return season && SEASON.myId && !inCamp() && SEASON.phase !== "offseason" ? sc : season ? seasonScreen() : "home";
  // (the top 25 is a college screen: a save left on it that's now in high school or the pros goes to the season)
  if (sc === "top25") return season && SEASON.lvl === "col" && SEASON.myId ? sc : season ? seasonScreen() : "home";
  if (sc === "season") return season ? seasonScreen() : "home";
  if (["standings", "schedule", "build", "picture", "polls", "awards", "news", "alumni", "hof", "life", "campus"].includes(sc)) return season ? sc : "home";
  return SCREENS[sc] ? sc : "home";
}
// The page reads what IndexedDB holds first (store.js), then starts. An error while starting is
// passed to the start-up check in index.html, as if it had happened outside the promise.
function start() {
  if (typeof indexedDB === "undefined" || !indexedDB) { startNow(); return; }
  idbLoadAll().then(() => {
    try { startNow(); } catch (e) {
      const m = /([a-z][a-z0-9+.-]*:\/\/[^\s)]*\/js\/[^\s):]+):(\d+)/i.exec(String(e && e.stack || ""));
      // (and the calls that led there, file and line, so a report from the iPhone app says where it went wrong)
      const trail = (String(e && e.stack || "").match(/[^\s(@]*\/js\/[^\s):?]+(?:\?[^\s):]*)?:\d+/g) || []).slice(0, 6).map(x => x.replace(/^.*\/js\//, "").replace(/\?[^:]*/, "")).join(", ");
      try { window.dispatchEvent(new ErrorEvent("error", { message: String(e && e.message || e) + (trail ? ` (at ${trail})` : ""), error: e, filename: m ? m[1] : location.origin + location.pathname.replace(/[^/]*$/, "") + "js/ui.js", lineno: m ? +m[2] : 0 })); } catch (e2) { /* nothing more to do */ }
    }
  });
}
function startNow() {
  const saved = loadSaved();
  loadNames();
  if (saved) { APP = saved.app; S = saved.game && saved.game.teams ? saved.game : null; SEASON = saved.season || null; CAREER = saved.career || null; OTHER = saved.other || null; THIRD = saved.third || null; }
  // Your careers, and the names this one keeps (legacy.js)
  readOldWorlds(); readSlots(); sortOldWorlds();
  if (saved) settleNames(saved.names, !saved.app.slot);
  nameAll();
  if (!APP || !APP.ex) { APP = { v: 1, screen: "home", ex: null, view: null, slot: 1 }; newExhibition(); }
  if (!APP.slot) APP.slot = 1;
  // What's open to this player (unlock.js)
  accessStart(!!saved || Object.keys(SLOTS).length > 0);
  relinkCareer();
  // The skill tree replaced perks (Milestone 15): an older career gets its perks' XP back to spend
  treeUpgrade();
  APP.screen = startScreen();
  if (APP.screen === "saves") openSaves();
  if (SEASON && isMyGame() && S.phase === "final") recordMyGame();
  recordCareerSeason();
  // After an update, what's new comes first (ui_legacy.js)
  const news = newsAtStart(!!saved);
  checkStorage();
  // A screen that can't draw from this save doesn't lock the game: it opens on the season (or the
  // main menu) instead, and only a save that can't open anywhere shows the error
  try { render(); } catch (e) {
    if (typeof console !== "undefined") console.error(e);
    APP.view = null; APP.screen = SEASON && SEASON.myId ? seasonScreen() : "home";
    try { render(); } catch (e2) { APP.screen = "home"; render(); }
  }
  // (a screen reader starts at its heading, not at the buttons above it)
  if (news && typeof document !== "undefined") { const h = document.querySelector("#app [data-focus]"); if (h) h.focus(); }
  // The page started: later errors aren't a mix of old and new files (index.html), and the fresh-load
  // mark comes off the address
  if (typeof window !== "undefined" && window.FTS_BOOT) { window.FTS_BOOT.ok = true; try { if (/[?&]fresh=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* fine */ } }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled) tapAct(b.dataset.a, b.dataset); });
  // Text boxes keep what's typed without redrawing. Return moves on to the next box, or does the
  // box's action (data-enter).
  document.addEventListener("input", e => { const el = e.target; if (el && el.dataset && el.dataset.in) typed(el.dataset.in, el.value); });
  document.addEventListener("keydown", e => {
    const el = e.target;
    if (e.key !== "Enter" || !el || !el.dataset || el.tagName === "TEXTAREA") return;
    if (el.dataset.next) { const n = document.getElementById(el.dataset.next); if (n) { e.preventDefault(); n.focus(); } }
    else if (el.dataset.enter) { e.preventDefault(); tapAct(el.dataset.enter, el.dataset); }
  });
  // (a God mode box takes effect when you leave it or press Return: ui_god.js)
  document.addEventListener("change", e => { const el = e.target; if (el && el.dataset && el.dataset.god != null) godTyped(el.dataset.god, el.value); if (el && el.id === "importfile" && el.files && el.files[0]) openSaveFile(el.files[0]); if (el && el.id === "newnames" && el.files && el.files[0]) openNewNames(el.files[0]); if (el && el.id === "namesfile" && el.files && el.files[0]) openNamesFile(el.files[0]); });
  start();
} else {
  // Headless test hook (tests/ load the scripts into Node)
  globalThis.__fts = { act, start, autoStep, simToEnd, initGame, cont, startPlay, newExhibition, startExhibition, typed,
    get S() { return S; }, set S(v) { S = v; }, get APP() { return APP; }, set APP(v) { APP = v; },
    get SEASON() { return SEASON; }, set SEASON(v) { SEASON = v; }, get OTHER() { return OTHER; }, set OTHER(v) { OTHER = v; }, get THIRD() { return THIRD; }, set THIRD(v) { THIRD = v; }, get CAREER() { return CAREER; }, set CAREER(v) { CAREER = v; } };
}
