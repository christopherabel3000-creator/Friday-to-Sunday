// Friday to Sunday: God mode (Milestone 11). An extra tool for the players who like one, off by default
// and never needed to play: set any player's ratings and potential, a team's prestige, any coach's
// ratings and your coach's perks, sim your game to a win or a loss, force how other games end, and
// force pro trades. Each career has its own switch (CAREER.god). The screens are in ui_god.js.
"use strict";

const godOn = () => !!(typeof CAREER !== "undefined" && CAREER && CAREER.god);
function setGodMode(on) {
  if (!CAREER) return false;
  if (on) CAREER.god = true; else delete CAREER.god;
  return true;
}
// A number typed in a God mode box: a whole number from 1 to 99, or null
const godNum = v => { const n = Math.round(+v); return String(v).trim() !== "" && isFinite(n) && n >= 1 && n <= 99 ? n : null; };
const godRound = x => Math.round(x * 10) / 10;

/* ---------- Players ---------- */
// What God mode sets on a player besides his ratings
const GOD_TRAITS = [["pot", "Potential"], ["eth", "Work ethic"], ["sta", "Stamina"], ["hlt", "Health"]];
const godTrait = k => GOD_TRAITS.some(([x]) => x === k);
const godGet = (p, k) => godTrait(k) ? p[k] : p.r[k];
function godPut(p, k, n) {
  if (!godTrait(k)) { p.r[k] = n; return; }
  p[k] = n;
  // (the staff's estimate of his potential is right from then on)
  if (k === "pot") p.potSeen = potBand(n);
}
// A high school or college team on paper is rebuilt from its seed whenever it's needed, so a change
// is kept as how far each number is from what the rebuilt team had (W.godP: { player id: { key:
// points } }), and is added back every time it's rebuilt (rebuildSchool, rosterAt), growth and all. A
// team kept in full is changed where it is, and keeps the difference too, for when it goes back on
// paper. Player ids are never the same in two worlds, so every world's changes are looked at.
// Returns whether anyone changed.
function godApply(players) {
  const Gs = typeof SEASON === "undefined" ? [] : [SEASON, OTHER, THIRD].map(W => W && W.godP).filter(Boolean);
  if (!Gs.length) return false;
  let any = false;
  players.forEach(p => Gs.forEach(G => {
    const e = G[p.id];
    if (!e) return;
    for (const k in e) if (godTrait(k) || (p.r && p.r[k] != null)) { godPut(p, k, clamp(godGet(p, k) + e[k], 1, 99)); any = true; }
  }));
  return any;
}
// The team on the roster or player screen, when God mode can change it: one in the world you coach
// in, outside a game
function godSchool() {
  if (!godOn() || typeof APP === "undefined" || !APP.view || viewCtx() !== "season" || !SEASON || !SEASON.schools) return null;
  return SEASON.schools[APP.view.team] || null;
}
// Sets one number of the player on the player screen (a rating, or a GOD_TRAITS key). Returns the
// player, or null.
function godSetPlayer(k, v) {
  const n = godNum(v), sum = godSchool(), pid = APP.view && APP.view.player;
  if (n == null || !sum || pid == null || !(godTrait(k) || ATTRS.includes(k))) return null;
  // A pro team on paper keeps its players as short records, as they were when the season started,
  // and its roster screen adds the weeks of practice since. His record is changed so that, practice
  // and all, he shows the number set.
  if (isPro(sum.cls) && !isFull(sum)) {
    const list = ["roster", "psr"].find(x => (sum[x] || []).some(r => r.startsWith(`${pid}|`)));
    if (!list) return null;
    const i = sum[list].findIndex(r => r.startsWith(`${pid}|`)), shown = () => { REBUILT.clear(); return playerById(depthTeam(APP.view.team), pid); };
    let q = shown();
    for (let t = 0; t < 3 && q && godGet(q, k) !== n; t++) {
      const rec = unpackPlayer(sum[list][i]);
      godPut(rec, k, clamp(godGet(rec, k) + n - godGet(q, k), 1, 99));
      sum[list][i] = packPlayer(rec);
      q = shown();
    }
    sum.rating = schoolRating(proRoster(sum));
    return q;
  }
  const full = isFull(sum), tm = full ? sum : depthTeam(APP.view.team), p = playerById(tm, pid);
  if (!p) return null;
  if (!isPro(sum.cls)) {
    // (on paper, the difference is from the player as the seed and his practice make him, worked out
    // again so a number held at 1 or 99 doesn't throw it off)
    const G = SEASON.godP || (SEASON.godP = {}), e = G[pid] || (G[pid] = {}), raw = full ? null : playerById(rebuildSchool(sum, practiceWeeks(), true), pid);
    const d = raw ? n - godGet(raw, k) : (e[k] || 0) + n - godGet(p, k);
    if (d) e[k] = d; else delete e[k];
    if (!Object.keys(e).length) delete G[pid];
  }
  const before = schoolRating(tm);
  godPut(p, k, n);
  // (another team's depth chart follows the change; yours is yours to set)
  if (sum.id !== SEASON.myId) tm.depth = autoDepth(tm);
  if (full) { sum.rating = schoolRating(sum); return p; }
  // On paper: the team's quick-sim ratings move as far as its starters did (a college program's for
  // this season: colRating)
  const after = schoolRating(tm), dO = after.off - before.off, dD = after.def - before.def;
  if (isCollege(sum.cls)) {
    const b = sum.godB && sum.godB.y === SEASON.year ? sum.godB : { y: SEASON.year, o: 0, d: 0 };
    sum.godB = { y: SEASON.year, o: godRound(b.o + dO), d: godRound(b.d + dD) };
    sum.rating = colRating(sum, SEASON.year);
  } else if (sum.rating) sum.rating = Object.assign({}, sum.rating, { off: godRound(sum.rating.off + dO), def: godRound(sum.rating.def + dD) });
  return p;
}

/* ---------- Teams and coaches ---------- */
// The team on the roster screen: its prestige ("trad"), or one of its coach's ratings ("coach", k).
// Prestige set here is this career's, not a name list's: it isn't pinned the way the names screen
// pins it. Returns whether it changed.
function godSetTeam(part, k, v) {
  const n = godNum(v), s = godSchool();
  if (n == null || !s) return false;
  if (part === "trad") {
    const was = s.pEd;
    applyPrestige(SEASON, s, n);
    if (was === undefined) delete s.pEd; else s.pEd = was;
    REBUILT.clear();
    refreshExpect();
    return true;
  }
  if (part !== "coach" || !COACH_RATINGS.some(([x]) => x === k) || !s.coach || isYou(s.coach)) return false;
  s.coach[k] = n;
  if (isFull(s)) s.rating = schoolRating(s);
  else if (isPro(s.cls)) s.rating = schoolRating(proRoster(s));
  else if (isCollege(s.cls)) s.rating = colRating(s, SEASON.year);
  else if (s.rating) s.rating = Object.assign({}, s.rating, { c: Math.round((s.coach.off + s.coach.def) / 2) });
  REBUILT.clear();
  return true;
}
// One of your coach's ratings, set outright
function godSetCoach(k, v) {
  const n = godNum(v), c = CAREER && CAREER.coach;
  if (!godOn() || n == null || !c || !COACH_RATINGS.some(([x]) => x === k)) return false;
  c[k] = n;
  if (SEASON && SEASON.myId) mySchool().rating = schoolRating(mySchool());
  return true;
}
// A perk given, or taken away, for nothing. Returns what to read out.
function godPerk(k) {
  const c = CAREER && CAREER.coach, P = PERKS[k];
  if (!godOn() || !c || !P) return "";
  if (coachHas(c, k)) { c.perks = c.perks.filter(x => x !== k); return `${P.name}: taken away.`; }
  (c.perks = c.perks || []).push(k);
  return `${P.name}: learned. ${P.desc}`;
}

/* ---------- Results ---------- */
// Your game this week is played again until it ends the way you chose, up to GOD_TRIES times or
// GOD_MS of simming. If it still hasn't, its score is turned around (a tie gets a field goal).
const GOD_TRIES = 20, GOD_MS = 1500;
function godSim(want) {
  const gm = SEASON && SEASON.myId ? myGameIn(SEASON.week) : null, me = SEASON && SEASON.myId;
  if (!godOn() || !gm || played(gm) || inCamp() || !["win", "loss"].includes(want)) return false;
  // (every try plays with the depth chart you set for this game)
  const nd = SEASON.nextDepth, dm = SEASON.depthMode, t0 = Date.now();
  for (let k = 0; k < GOD_TRIES; k++) {
    SEASON.nextDepth = nd; SEASON.depthMode = dm;
    if (!startMyGame()) return false;
    simToEnd();
    const mi = S.teams.findIndex(t => t.id === me), mine = S.teams[mi].score, theirs = S.teams[1 - mi].score;
    if (want === "win" ? mine > theirs : mine < theirs) break;
    if (k === GOD_TRIES - 1 || Date.now() - t0 > GOD_MS) {
      if (mine === theirs) S.teams[want === "win" ? mi : 1 - mi].score += 3;
      else { const t = S.teams[0].score; S.teams[0].score = S.teams[1].score; S.teams[1].score = t; }
      break;
    }
  }
  return recordMyGame();
}
// Another game set to end one way: gm.force is "h" (the home team wins) or "a". It's played as always,
// and if the other team wins, the scores are turned around (a tie gets the winner a field goal).
// Nothing is forced while God mode is off.
function godForce(gm) {
  if (!gm || !gm.force || !godOn() || !played(gm)) return;
  const want = gm.force === "h" ? gm.h : gm.a;
  if (winnerOf(gm) === want) return;
  if (gm.hs === gm.as) { if (want === gm.h) gm.hs += 3; else gm.as += 3; return; }
  const t = gm.hs; gm.hs = gm.as; gm.as = t;
}
// This week's games other than yours, by their place in the week's list: [[index, game]] for the
// ones still to be played
function godWeekGames() {
  if (!SEASON || !SEASON.weeks || inCamp() || ["over", "offseason", "pick"].includes(SEASON.phase)) return [];
  return weekGames(SEASON.week).map((gm, i) => [i, gm]).filter(([, gm]) => !played(gm) && !gameHas(gm, SEASON.myId));
}
// Sets how one of them ends: "h", "a", or "" to let it play. Returns the game, or null.
function godSetForce(i, v) {
  const hit = godWeekGames().find(([k]) => k === +i), gm = hit && hit[1];
  if (!godOn() || !gm || !["h", "a", ""].includes(v)) return null;
  if (v) gm.force = v; else delete gm.force;
  return gm;
}

/* ---------- Trades ---------- */
// The trade being built goes through as it is, whatever the other team says and whenever it is: for
// your team, or between two others (T.from). A team left over its roster limit lets its lowest-rated
// players go, as in any trade, and a team over the cap gets under it when the league year turns.
// Returns what to read out.
function godTrade() {
  const W = SEASON, T = APP.trade;
  if (!godOn() || !inPros() || !T || !W.schools[T.with]) return "";
  if (isMyGame() && S.phase !== "final") return "Finish your game first.";
  const from = T.from && W.schools[T.from] ? T.from : W.myId;
  if (!T.give.players.length && !T.give.picks.length && !T.get.players.length && !T.get.picks.length) return "Add something to the trade.";
  const people = id => { const s = W.schools[id], f = isFull(s) ? s : proRoster(s); return f.players.concat(f.ps || []); };
  const before = people(from).concat(people(T.with)), text = tradeText(W, T, from);
  doTrade(W, T, from);
  const still = new Set(people(from).concat(people(T.with)).map(p => p.id)), cut = before.filter(p => !still.has(p.id));
  const said = `${from === W.myId ? "You forced a trade" : "A forced trade"}: ${text}`;
  (W.off ? W.off.news : (W.news[Math.max(1, W.week - 1)] = W.news[Math.max(1, W.week - 1)] || [])).push(said);
  APP.trade = null;
  return `Done. ${text}${cut.length ? ` To make room, let go: ${andList(cut.map(fullName))}.` : ""}`;
}
