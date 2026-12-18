// Friday to Sunday: the new interface (Milestone 12). The tab bar, the Building tab, the playoff picture
// all season, the Sim Week button and what needs you on Home, and your school's colors.
"use strict";

/* ---------- The tabs ---------- */
// Five tabs along the bottom of every screen of a career but game day. Each tab remembers the last
// screen opened in it (APP.tabs: { tab: { s: screen, v: roster view } }); tapping the tab you're on
// goes back to its first screen (tabHub).
const TABS = [["home", "Home"], ["schedule", "Schedule"], ["roster", "Roster"], ["build", "Building"], ["career", "Career"]];
const TAB_OF = {
  season: "home", preport: "home", scout: "home", summary: "home", offseason: "home", review: "home", carousel: "home", market: "home", joblook: "home", newyear: "home", signing: "home",
  schedule: "schedule", standings: "schedule", bracket: "schedule", top25: "schedule", picture: "schedule", ncsched: "schedule", polls: "schedule", awards: "schedule", leaders: "schedule", news: "home",
  practice: "roster", install: "roster", schemes: "roster", gameplan: "roster", duties: "roster", staff: "build",
  build: "build", fund: "build", halls: "build", recruits: "build", board: "build", prospect: "build", rfind: "build", portal: "build", cap: "build", gm: "build", trade: "build",
  dboard: "build", dprospect: "build", dfind: "build", draftroom: "build", falist: "build", faplayer: "build",
  coach: "career", life: "career", campus: "build", history: "career", program: "career", rbook: "career", coaches: "career", coachrec: "career", names: "career", careers: "career", worlds: "career", saves: "career", alumni: "career", hof: "career"
};
// The screens a tab can come back to; anything else (one prospect, a trade in the making) opens the
// tab's first screen instead
const TAB_KEEP = new Set(["life", "campus", "alumni", "hof", "polls", "awards", "news", "season", "week", "preport", "scout", "schedule", "standings", "bracket", "top25", "picture", "ncsched", "roster", "player", "practice", "install", "schemes", "gameplan",
  "build", "staff", "fund", "halls", "recruits", "board", "portal", "cap", "gm", "dboard", "falist", "coach", "history", "coaches", "names", "careers", "worlds", "changelog"]);
const TAB_ACCENT = { schedule: "#22407D", build: "#A8501A", career: "#5A3990" };
// The tab bar shows in a career with a school (or a coordinator's job), on every screen but game day,
// the sims and the screens before the job
function tabsOn() {
  if (typeof helpOpen !== "undefined" && helpOpen) return false;
  if (!APP || !CAREER || CAREER.wait || !SEASON || !SEASON.myId || SEASON.phase === "pick" || !SEASON.schools[SEASON.myId]) return false;
  const sc = APP.screen;
  if (["game", "simming", "newcoach", "pick", "pickany", "turning", "exhibition", "god", "godres", "whatsnew"].includes(sc)) return false;
  if (["roster", "player", "depth"].includes(sc) && viewCtx() !== "season") return false;
  if (sc === "duties" && dutyLive()) return false;
  return true;
}
// The tab a screen is in: its own, your roster's, or (the main menu) none. A screen that can be reached
// from more than one tab (a week's results, another team's roster) stays in the tab it was opened from.
function curTab() {
  const sc = APP.screen;
  if (sc === "home") return "";
  if (TAB_OF[sc]) return TAB_OF[sc];
  if (["roster", "player", "depth"].includes(sc) && APP.view && APP.view.team === SEASON.myId) return "roster";
  return TABS.some(t => t[0] === APP.tab) ? APP.tab : "home";
}
// Called as each screen draws: which tab it's in, and that it's the tab's last screen
function noteTab() {
  if (!tabsOn()) return;
  const t = curTab();
  if (!t) return;
  APP.tab = t;
  if (TAB_KEEP.has(APP.screen)) (APP.tabs = APP.tabs || {})[t] = { s: APP.screen, v: APP.view ? clone(APP.view) : null };
}
function tabBar() {
  const t = curTab();
  return `<nav class="tabbar" aria-label="Sections">${TABS.map(([k, nm]) => `<button class="tab" data-a="tab" data-v="${k}"${k === t ? ' aria-current="page"' : ""}>${nm}</button>`).join("")}</nav>`;
}
/* ---------- Game day tabs (Dec 2026) ---------- */
// During a game, its own bar: Game, Play-by-play, Team stats, Box score, and Lineups and subs (the
// lineup screen, and the players and depth charts opened from it). S.gtab: the game screen's tab.
const GTABS = [["game", "Game"], ["pbp", "Play-by-play"], ["team", "Team stats"], ["box", "Box score"], ["lineup", "Lineups and subs"]];
const GTAB_VIEWS = { pbp: () => vGPlays(), team: () => vGTeam(), box: () => vGBox() };
function gameTabsOn() {
  if ((typeof helpOpen !== "undefined" && helpOpen) || !S || !S.teams || !APP) return false;
  if (APP.screen === "game") return true;
  return ["roster", "player", "depth"].includes(APP.screen) && viewCtx() === "game";
}
const curGTab = () => APP.screen !== "game" ? "lineup" : GTAB_VIEWS[S.gtab] ? S.gtab : "game";
function gameTabBar() {
  const t = curGTab(), both = S.teams[0].cpu && S.teams[1].cpu;
  return `<nav class="tabbar gtabs" aria-label="Game">${GTABS.map(([k, nm]) => `<button class="tab" data-a="gtab" data-v="${k}"${k === t ? ' aria-current="page"' : ""}>${k === "lineup" && both ? "Rosters" : nm}</button>`).join("")}</nav>`;
}
function goGTab(k) {
  if (!S || !S.teams || !GTABS.some(t => t[0] === k)) return;
  // (the lineup screen's Back goes to the Game tab)
  if (k === "lineup") { S.gtab = undefined; APP.view = { ctx: "game", team: Math.max(0, myGameTeam()), back: "game" }; APP.screen = "roster"; return; }
  S.gtab = k === "game" ? undefined : k;
  APP.screen = "game";
}
// A tab's first screen
function tabHub(k) {
  const home = seasonScreen();
  if (k === "home") APP.screen = home;
  else if (k === "schedule") APP.screen = "schedule";
  else if (k === "roster") { APP.view = { ctx: "season", team: SEASON.myId, pair: [SEASON.myId], back: home }; APP.screen = "roster"; }
  else if (k === "build") APP.screen = "build";
  else if (k === "career") { APP.coachBack = home; APP.screen = "coach"; }
}
function goTab(k) {
  const cur = curTab(), mem = (APP.tabs || {})[k];
  APP.reportView = null;
  // (in the offseason, Home is always the step you're on, never a screen from the season)
  const step = k === "home" && SEASON.phase === "offseason";
  if (k !== cur && !step && mem && mem.s && TAB_KEEP.has(mem.s)) {
    const was = { s: APP.screen, v: APP.view };
    APP.screen = mem.s; APP.view = mem.v ? clone(mem.v) : null;
    // (the screen it was on still has to make sense: the week since played, the offseason over)
    if (startScreen() === mem.s && tabsOn() && curTab() === k) { APP.tab = k; return; }
    APP.screen = was.s; APP.view = was.v;
  }
  APP.tab = k;
  tabHub(k);
}
function tabsAct(a, ds) {
  switch (a) {
    case "gtab": if (gameTabsOn()) { goGTab(ds.v); scrollTop(); } return true;
    case "tab": if (tabsOn() && TABS.some(t => t[0] === ds.v)) { goTab(ds.v); scrollTop(); } return true;
    case "picture": if (SEASON && SEASON.myId) { APP.screen = "picture"; scrollTop(); } return true;
  }
  return false;
}

/* ---------- Colors ---------- */
// Your school's color as the accent: buttons, the current tab and each screen's top edge. It's darkened
// until white text on it reads at 4.5 to 1 or better (WCAG AA), in light and dark mode alike.
function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgbHex(c) { return "#" + c.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join(""); }
function lumOf(c) { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }
function contrastOf(a, b) { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function accentFor(hex) {
  let c = hexRgb(hex) || [46, 107, 63];
  for (let k = 0; k < 40 && contrastOf(c, [255, 255, 255]) < 4.5; k++) c = c.map(x => x * .92);
  return rgbHex(c);
}
function paintAccent() {
  if (typeof document === "undefined") return;
  const on = tabsOn(), root = document.documentElement, app = document.getElementById("app");
  document.body.classList.toggle("hastabs", on);
  document.body.classList.toggle("hasgtabs", !on && gameTabsOn());
  if (!on) { root.style.removeProperty("--accent"); if (app) app.style.removeProperty("--tabcolor"); return; }
  const acc = accentFor(mySchool().color);
  root.style.setProperty("--accent", acc);
  if (app) app.style.setProperty("--tabcolor", TAB_ACCENT[curTab()] || acc);
}

/* ---------- Home: the Sim Week button, what needs you, the news ---------- */
// One button that moves the season on, named for what it does. It comes right after the screen's heading.
function simWeekBtn() {
  if (!SEASON || !SEASON.myId || !["preseason", "regular", "playoffs", "over"].includes(SEASON.phase)) return "";
  const n = SEASON.week, camp = inCamp(), gm = camp ? null : myGameIn(n);
  let a, label;
  if (isMyGame() && S.phase !== "final") { a = "resume"; label = "Back to the game"; }
  else if (camp) { a = "campnext"; label = SEASON.camp >= SEASON.pre ? "Sim the last week of camp" : "Sim this week of camp"; }
  else if (SEASON.phase === "over") { if (movedSchools()) return ""; a = "summary"; label = "Season summary"; }
  else if (gm && !played(gm)) { a = "simgame"; label = confirming === "simgame" ? "Tap again to leave the exhibition" : "Sim this week"; }
  else if (gm) { a = "weekdone"; label = `Finish ${weekName(n).toLowerCase()}`; }
  else { a = "simweek"; label = "Sim this week"; }
  return `<button class="btn sim" data-a="${a}" data-k="sim">${label}</button>`;
}
// The starters who can't play this week, and other things waiting for you
function needsPanel() {
  if (!SEASON || !SEASON.myId || ["over", "offseason"].includes(SEASON.phase)) return "";
  const s = mySchool(), out = [], starters = new Set(), items = [];
  OFF_POS.concat(DEF_POS, ["K", "P"]).forEach(pos => (s.depth[pos] || []).slice(0, STARTERS[pos]).forEach(id => starters.add(id)));
  s.players.forEach(p => { if (p.inj && starters.has(p.id)) out.push(`${p.last} (${POS_INFO[p.pos] ? p.pos : posName(p.pos)}, ${p.inj.at === "grades" ? "ineligible" : injText(p.inj)})`); });
  if (out.length) items.push([`${plural(out.length, "starter")} out: ${andList(out)}. The next healthy player starts unless you change the depth chart.`, `<button class="btn ghost" data-a="tab" data-v="roster" data-k="need">Roster and depth chart</button>`]);
  if (inPros() && typeof cutWait === "function" && cutWait()) items.push([`Cutdown day: you're ${onActive(s).length - PRO_ACTIVE} over ${PRO_ACTIVE}.`, ""]);
  if (SEASON.lvl === "col" && !coordRole()) { const rec = recBoard(), dec = rec ? recDecisions(rec) : []; if (dec.length) items.push([`${plural(dec.length, "recruiting decision")} waiting for you.`, `<button class="btn ghost" data-a="board" data-k="need">Recruiting board</button>`]); }
  // Preseason camp is the last chance to hire a coordinator, or bring one from your last job (staff.js)
  if (staffOpen()) {
    const T = myStaff(), open = STAFF_ROLES.filter(r => !T[r]).map(r => COORD_ROLES[r].toLowerCase()), ask = STAFF_ROLES.filter(r => T.prev && T.prev[r] && !T.prev.said[r]).map(r => staffName(T.prev[r]));
    const up = STAFF_ROLES.filter(r => staffUp(T[r])).map(r => staffName(T[r]));
    const off = STAFF_ROLES.filter(r => T[r] && T[r].offer).map(r => staffName(T[r]));
    if (open.length || ask.length || up.length || off.length) items.push([`${off.length ? `${andList(off)} ${off.length > 1 ? "have offers" : "has an offer"} from a bigger program. ` : ""}${up.length ? `${andList(up)} ${up.length > 1 ? "need new contracts" : "needs a new contract"}. ` : ""}${open.length ? `You have no ${open.join(" or ")}. ` : ""}${ask.length ? `You can ask ${andList(ask)} to follow you from your last job.` : ""}`.trim(), `<button class="btn ghost" data-a="staff" data-k="need">Your coordinators</button>`]);
  }
  const xp = CAREER.xp || 0;
  if (xp >= 150) items.push([`${xp} XP to spend on your coach.`, `<button class="btn ghost" data-a="tab" data-v="career" data-k="xp">Your coach</button>`]);
  if (!items.length) return "";
  return `<section class="panel"><h3>Needs you</h3>${items.map(([t, b]) => `<p>${esc(t)}</p>${b}`).join("")}</section>`;
}
/* ---------- The Schedule tab ---------- */
// The rest of the tab, under the schedule's heading
function schedLinks() {
  if (!tabsOn()) return "";
  const col = SEASON.lvl === "col", post = !!(SEASON.bracket || SEASON.post);
  return `<div class="choices"><button class="btn ghost" data-a="standings">Standings</button><button class="btn ghost" data-a="picture">${post ? (col ? "The postseason" : "The playoff bracket") : "Playoff picture"}</button>${col ? `<button class="btn ghost" data-a="top25">Top 25</button>` : ""}<button class="btn ghost" data-a="polls">${inPros() ? "Power rankings" : "Polls"}</button><button class="btn ghost" data-a="awards">Awards</button><button class="btn ghost" data-a="leaders">Stat leaders</button></div>
    ${col && typeof ncPanel === "function" ? ncPanel() : ""}`;
}
// The playoff picture: the bracket once there is one, and before that who'd be in if the season ended today
function vPicture() {
  if (SEASON.lvl === "col") return SEASON.post ? vCPost() : colPicture();
  if (inPros()) return SEASON.post ? vPPost() : proPictureView();
  return SEASON.bracket ? vBracket() : hsPicture();
}
const pictureHead = (eyebrow, note) => `<div class="masthead"><p class="eyebrow">${esc(eyebrow)}</p><h2 data-focus tabindex="-1">Playoff picture</h2><p class="muted">${esc(note)}</p></div>`;
// "Round 2: the winner of A at B" and so on, from your place in a bracket of slots (in bracket order)
function pathLines(slots, i, names, rounds, teamText) {
  const out = [];
  for (let r = 1; r <= rounds.length && (1 << r) <= slots.length; r++) {
    const size = 1 << r, start = Math.floor(i / size) * size, half = size / 2, mine = Math.floor((i - start) / half);
    const other = slots.slice(start + (mine ? 0 : half), start + (mine ? half : size)).filter(Boolean);
    if (!other.length) { out.push(`${names[r - 1]}: a bye.`); continue; }
    out.push(`${names[r - 1]}: ${other.length === 1 ? teamText(other[0]) : other.length === 2 ? `the winner of ${teamText(other[0])} and ${teamText(other[1])}` : `one of ${other.slice(0, -1).map(teamText).join(", ")} or ${teamText(other[other.length - 1])}`}.`);
  }
  return out;
}
function hsPicture() {
  const me = SEASON.myId, upTo = Math.min(weeksDone(), REGULAR_WEEKS), list = arr => `<ul class="hlist">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const note = `The top two in each district make the ${SEASON.cls} state playoffs, 16 teams. District champions host the first round.`;
  if (upTo < 1) return `${pictureHead(`Class ${SEASON.cls} · Preseason`, note)}<section class="panel"><p>The picture fills in after week 1.</p></section><button class="btn ghost" data-a="back">Back</button>`;
  const top = {};
  for (let d = 1; d <= DISTRICTS; d++) top[d] = standings(d, upTo).slice(0, 2).map(r => r.id);
  const slots = BRACKET_ORDER.map(([d, p]) => top[d][p - 1]), place = id => top[districtOf(id)].indexOf(id) + 1;
  const tag = id => `${nameOf(id)} (District ${districtOf(id)} ${place(id) === 1 ? "leader" : "second"}, ${recText(recordOf(id, upTo))})`;
  const games = []; for (let k = 0; k < slots.length; k += 2) games.push(`${tag(slots[k + 1])} at ${tag(slots[k])}`);
  const i = slots.indexOf(me), r = standings(SEASON.district, upTo).find(x => x.id === me);
  const you = i < 0 ? [`You'd miss the playoffs: ${ordWord(r.place - 1)} in District ${SEASON.district}${upTo < DISTRICT_START ? ", before district play has started" : ""}.`]
    : [`You'd be in as the District ${SEASON.district} ${place(me) === 1 ? "leader" : "second-place team"}.`].concat(pathLines(slots, i, PLAYOFF_ROUNDS, PLAYOFF_ROUNDS, id => nameOf(id)));
  return `${pictureHead(`Class ${SEASON.cls} · Through ${weekName(upTo).toLowerCase()}`, `${note} If the season ended today:${upTo < DISTRICT_START ? " district play hasn't started, so this goes by the records so far." : ""}`)}
    <section class="panel"><h3>Your path</h3>${list(you)}</section>
    <section class="panel"><h3>First round</h3>${list(games)}</section>
    <button class="btn ghost" data-a="back">Back</button>`;
}
function colPicture() {
  const s = mySchool(), me = s.id, dv = APP.topDiv && DIVS[APP.topDiv] ? APP.topDiv : divOf(s), D = DIVS[dv], upTo = Math.min(weeksDone(), COL_REG);
  const ranks = colRanks(upTo), byRank = ids => ids.slice().sort((a, b) => ranks[a] - ranks[b]), list = arr => `<ol class="hlist">${arr.map(x => `<li>${x}</li>`).join("")}</ol>`;
  const out = new Set(SEASON.confs.filter(c => c.nopo).flatMap(c => c.ids));
  const all = byRank(Object.keys(SEASON.schools).filter(id => divOf(SEASON.schools[id]) === dv && !out.has(id))), confs = SEASON.confs.filter(c => D.levels.includes(c.cls) && !c.nopo);
  const champ = c => upTo ? confStandings(c.id, upTo)[0].id : byRank(c.ids)[0];
  let auto;
  if (dv === "FBS") {
    const g5 = all.find(id => SEASON.schools[id].cls === "G5" && SEASON.schools[id].conf), ind = all.slice(0, 12).filter(id => SEASON.schools[id].cls === "P4" && !SEASON.schools[id].conf);
    auto = confs.filter(c => c.cls === "P4").map(champ).concat(g5 ? [g5] : [], ind);
  } else auto = confs.map(champ);
  const field = new Set(auto);
  all.forEach(id => { if (field.size < D.field) field.add(id); });
  const seeds = byRank([...field]), P = 1 << Math.ceil(Math.log2(seeds.length)), slots = seedOrder(P).map(sd => sd <= seeds.length ? seeds[sd - 1] : null);
  const seedOf = id => seeds.indexOf(id) + 1, team = id => `No. ${seedOf(id)} ${nameOf(id)}`;
  const games = [], byes = [];
  for (let k = 0; k < slots.length; k += 2) { const a = slots[k], b = slots[k + 1]; if (a && b) { const hi = seedOf(a) < seedOf(b) ? a : b; games.push(`${team(hi === a ? b : a)} at ${team(hi)}`); } else byes.push(team(a || b)); }
  const names = ["First round"].concat(P >= 32 ? ["Second round"] : [], P >= 16 ? ["Quarterfinals"] : [], ["Semifinals", "Final"]);
  const i = slots.indexOf(me), rec = colRecord(me, upTo);
  const you = dv !== divOf(s) ? [] : out.has(me) ? ["Your conference doesn't play in the playoffs."] : i < 0 ? [`You'd be out: No. ${ranks[me]} in the ${D.name} rankings.${dv === "FBS" ? ` Six wins make a team bowl eligible; you have ${rec.w}.` : ""}`]
    : [`You'd be the No. ${seedOf(me)} seed${seeds.indexOf(me) < auto.length && auto.includes(me) ? ", in on a conference title" : ""}.`].concat(pathLines(slots, i, names, names, team));
  return `${pictureHead(`${SEASON.year} · ${upTo ? `Through ${weekName(upTo).toLowerCase()}` : "Preseason"}`, `If the ${D.name} field were picked today: ${D.field} teams${dv === "FBS" ? ", the four power conference champions, the best-ranked team from the other FBS conferences, and the best-ranked teams left" : ", the conference champions and the best-ranked teams left"}. A conference leader stands in for its champion.`)}
    <div style="display:grid;gap:6px" role="group" aria-label="Division"><span class="eyebrow" aria-hidden="true">Division</span><div class="seg">
      ${DIV_IDS.map(d => `<button data-a="topdiv" data-v="${d}" aria-pressed="${d === dv}">${DIVS[d].name}</button>`).join("")}</div></div>
    ${you.length ? `<section class="panel"><h3>Your path</h3><ul class="hlist">${you.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
    <section class="panel"><h3>The field</h3>${list(seeds.map(id => `${id === me ? "<b>" : ""}${esc(`${nameOf(id)}, ${recText(colRecord(id, upTo))}${auto.includes(id) ? ", conference leader" : ""}${id === me ? " (you)" : ""}`)}${id === me ? "</b>" : ""}`))}</section>
    <section class="panel"><h3>First round</h3>${byes.length ? `<p>${esc(`Byes: ${andList(byes)}.`)}</p>` : ""}<ul class="hlist">${games.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>
    <button class="btn ghost" data-a="back">Back</button>`;
}
function proPictureView() {
  const s = mySchool(), me = s.id, upTo = Math.min(weeksDone(), PRO_REG), mine = proCf(me), cfs = mine === "A" ? ["A", "P"] : ["P", "A"];
  const note = "Seven teams from each conference: the four division winners and three wild cards. The top seed has a bye; 2 hosts 7, 3 hosts 6 and 4 hosts 5.";
  if (upTo < 1) return `${pictureHead(`${SEASON.year} · Preseason`, note)}<section class="panel"><p>The picture fills in after week 1.</p></section><button class="btn ghost" data-a="back">Back</button>`;
  const conf = cf => {
    const seeds = proPicture(cf, upTo), team = id => `No. ${seeds.indexOf(id) + 1} ${nameOf(id)}`;
    const games = [[1, 6], [2, 5], [3, 4]].map(([h, a]) => `${team(seeds[a])} at ${team(seeds[h])}`);
    return `<section class="panel"><h3>${esc(PRO_CONF_NAMES[cf])}</h3><ol class="hlist">${seeds.map((id, k) => `<li${id === me ? ' class="me"' : ""}>${esc(`${nameOf(id)}, ${proRecText(proRecord(id, upTo))}${k < 4 ? ", division leader" : ", wild card"}${k === 0 ? ", bye" : ""}${id === me ? " (you)" : ""}`)}</li>`).join("")}</ol>
      <p class="sechead" role="heading" aria-level="4">Wild-card round</p><ul class="hlist">${games.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>`;
  };
  const seeds = proPicture(mine, upTo), k = seeds.indexOf(me);
  const you = k < 0 ? "You'd miss the playoff if the season ended today." : k === 0 ? "You'd be the top seed, with a bye." : `You'd be the No. ${k + 1} seed, ${k < 4 ? "hosting" : "at"} No. ${8 - k} ${nameOf(seeds[7 - k])} in the wild-card round.`;
  return `${pictureHead(`${SEASON.year} · Through ${weekName(upTo).toLowerCase()}`, `${note} If the season ended today:`)}
    <section class="panel"><h3>Your path</h3><p>${esc(you)}</p></section>
    ${cfs.map(conf).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- The Building tab ---------- */
// What brings players in, by level: the program fund and college offers in high school, recruiting and
// the portal in college, the cap, the GM, the draft and free agency in the pros
function vBuild() {
  const s = mySchool(), off = SEASON.phase === "offseason", gone = leavingSchool(), role = coordRole();
  const note = (h, t) => `<section class="panel"><h3>${h}</h3><p>${esc(t)}</p></section>`;
  let body = "";
  if (role) body = note("The head coach's job", "As a coordinator, you coach your side of the ball. Building the roster is the head coach's job.");
  else if (gone) body = note("Your new job", "You're moving on. Building the roster starts at your new job.");
  else if (inPros()) {
    const ctl = CAREER.job && CAREER.job.ctl;
    body = `<section class="panel"><h3>${ctl ? "Your front office" : "Your general manager"}</h3><p>${esc(gmLine())}</p>
      <div class="choices"><button class="btn ghost" data-a="cap">The salary cap: ${esc(bigMoney(capRoom(s)))} of room</button><button class="btn ghost" data-a="gm">${ctl ? "The front office" : "Requests for the GM"}</button>${ctl && tradesOpen(SEASON) ? `<button class="btn ghost" data-a="trade">Trades</button>` : ""}</div></section>
      ${SEASON.draft ? `<section class="panel"><h3>The ${SEASON.draft.year} draft</h3><div class="choices"><button class="btn ghost" data-a="dboard">Draft board</button>${off && marketClosed() && (!SEASON.off || SEASON.off.stage === "draft") && !SEASON.draft.done ? `<button class="btn ghost" data-a="draftroom">The draft room</button>` : ""}</div></section>` : ""}
      ${off ? offseasonFAPanels() : note("Free agency", "Free agency opens in the offseason, after the re-signing period.")}`;
  } else if (SEASON.lvl === "col") {
    body = `${recPanel() || note("Recruiting", "Your recruiting board opens with the next class.")}
      ${off ? portalPanel() || note("The transfer portal", "The portal isn't open right now.") : note("The transfer portal", "The portal opens once a year, after the postseason.")}
      ${campusPanel()}`;
  } else {
    const books = off && marketClosed();
    body = `${recruitPanel()}
      ${books ? `<section class="panel"><h3>The program fund</h3><p>Booster money, fundraisers, facilities and one-season purchases.</p><button class="btn ghost" data-a="fund">The program fund</button></section>
      <section class="panel"><h3>Hallway recruiting</h3><p>${esc(`${plural(pitchesLeft(), "pitch", "pitches")} left to bring athletes out for football.`)}</p><button class="btn ghost" data-a="halls">Talk to them</button></section>`
      : note("The program fund and hallway recruiting", off ? "They open once the job market closes." : "They open in the offseason: booster money, fundraisers, facilities, and pitching athletes to come out for football.")}`;
  }
  return `
    <div class="masthead">
      <p class="eyebrow">${esc(nameOf(s.id))}</p>
      <h2 data-focus tabindex="-1">Building</h2>
      <p class="muted">${esc(inPros() ? "The cap, the front office, the draft and free agency." : SEASON.lvl === "col" ? "Recruiting, NIL and the transfer portal." : "Your players' college recruiting, the program fund and facilities, and hallway recruiting.")}</p>
    </div>
    ${body}
    ${coordsPanel()}`;
}

/* ---------- The Career tab ---------- */
function careerLinks() {
  if (!tabsOn()) return "";
  return `<section class="panel"><h3>More</h3>
    <div class="choices"><button class="btn ghost" data-a="history">History</button><button class="btn ghost" data-a="coaches">Coaches page</button></div>
    <div class="choices"><button class="btn ghost" data-a="careers">Careers and worlds</button><button class="btn ghost" data-a="changelog">What's new</button></div>
    <button class="btn ghost" data-a="life">Your money and home</button>
    ${tipsOn() ? `<button class="btn ghost" data-a="tips">Leave a tip</button>` : ""}
    <div class="choices"><button class="btn ghost" data-a="alumni">Your players in the pros</button><button class="btn ghost" data-a="hof">Hall of Fame</button></div>
    <div class="choices"><button class="btn ghost" data-a="names">Names</button><button class="btn ghost" data-a="saves">Saves</button></div>
    <button class="btn ghost" data-a="presstoggle" aria-pressed="${!CAREER.noPress}">Press conferences${CAREER.noPress ? ": off" : ": on"}</button>
    <button class="btn ghost" data-a="gohome">Main menu</button></section>`;
}

/* ---------- The Roster tab ---------- */
// Under your roster's heading: the week's practice, the game plan and your schemes
function rosterLinks(i) {
  if (!tabsOn() || viewCtx() !== "season" || i !== SEASON.myId) return "";
  const gm = myGameIn(SEASON.week), plan = !inCamp() && SEASON.phase !== "offseason" && gm && !played(gm);
  return `<div class="choices"><button class="btn ghost" data-a="practice">Practice plan</button>${plan ? `<button class="btn ghost" data-a="gameplan">Game plan</button>` : ""}<button class="btn ghost" data-a="schemes">Schemes</button>${myStaff() && !leavingSchool() ? `<button class="btn ghost" data-a="duties">Who calls the plays</button>` : ""}</div>`;
}
