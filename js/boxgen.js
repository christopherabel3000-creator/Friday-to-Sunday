// Friday to Sunday: box scores for every game (Dec 2026). Your own games keep the stats the game engine
// played (SEASON.boxes, written when the game ends). Every other game's box score is worked out from its
// final score, both teams' ratings and both coaches' styles, on each team's full roster, with dice
// seeded by the game, so it's the same every time it's opened and nothing big is saved. Season totals,
// stat leaders, the award races and the stat lines in history all add up these box scores.
"use strict";

/* ---------- Rosters ---------- */
// A team's players for box scores: everyone, with the depth chart, as the team stood at the start of the
// season (a school on paper is rebuilt from its seed, as everywhere else). Kept while the page is open.
const BOX_ROSTERS = new Map();
function boxTeam(W, id) {
  const sum = W.schools[id];
  if (!sum) return null;
  const key = `${W.seed}:${W.year}:${id}`;
  if (BOX_ROSTERS.has(key)) return BOX_ROSTERS.get(key);
  const t = isFull(sum) ? sum : inWorld(W, () => rosterAt(sum, W.year));
  if (!t.depth || !t.depth.QB) t.depth = autoDepth(t);
  // Only what box scores read: each player's name, position and rating, and the depth chart
  const players = {};
  t.players.forEach(p => { players[p.id] = { id: p.id, first: p.first, last: p.last, pos: p.pos, o: ovr(p, p.pos) }; });
  const depth = {};
  for (const pos in t.depth) depth[pos] = (t.depth[pos] || []).filter(pid => players[pid]);
  const out = { id, players, depth, off: sum.off || (sum.coach && sum.coach.off_style) || "bal", def: sum.def || (sum.coach && sum.coach.def_style) || "bal", rating: sum.rating || { off: 50, def: 50 } };
  if (BOX_ROSTERS.size > 1500) BOX_ROSTERS.clear();
  BOX_ROSTERS.set(key, out);
  return out;
}
const boxPlayer = (T, pid) => (T && T.players[pid]) || null;

/* ---------- The numbers ---------- */
const BOX_LEVEL = { hs: { punt: 34, ypa: 6.6, base: 100, pass: -.04 }, col: { punt: 41, ypa: 7.2, base: 115, pass: 0 }, pro: { punt: 45, ypa: 6.4, base: 122, pass: .02 } };
const BOX_PASS = { air: .66, wc: .6, bal: .52, gnp: .4, opt: .3 };
const boxLevelOf = s => (isPro(s.cls) ? "pro" : isCollege(s.cls) ? "col" : "hs");
// Splits a whole number among weights (the largest remainders get the leftovers), so the parts add up
function boxSplit(total, weights) {
  const sum = weights.reduce((n, w) => n + Math.max(0, w), 0) || 1, raw = weights.map(w => total * Math.max(0, w) / sum), out = raw.map(Math.floor);
  let left = total - out.reduce((n, x) => n + x, 0);
  raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}
// One at a time, by weight (for touchdowns, interceptions and sacks)
function boxPick(g, weights) {
  const sum = weights.reduce((n, w) => n + Math.max(0, w), 0);
  let r = g.f() * sum;
  for (let i = 0; i < weights.length; i++) { r -= Math.max(0, weights[i]); if (r <= 0) return i; }
  return weights.length - 1;
}
// How a score was made: touchdowns, field goals, safeties, and the tries after the touchdowns
function boxParts(g, pts) {
  let best = null;
  for (let s = 0; s <= 1; s++) for (let f = 0; f <= 8; f++) for (let t = 0; t <= 12; t++) {
    const extra = pts - 6 * t - 3 * f - 2 * s;
    if (extra < 0 || extra > 2 * t) continue;
    // Most tries are kicks that go in; fewer field goals than touchdowns; safeties are rare
    const cost = Math.abs(extra - t) * 2 + s * 6 + Math.max(0, f - t - 1) * 1.5 + Math.abs(f - clamp(pts / 14, .6, 2)) * 1.6 + g.f() * 1.4;
    if (!best || cost < best.cost) best = { t, f, s, extra, cost };
  }
  if (!best) return { t: 0, f: 0, s: 0, xp: 0, xpa: 0, two: 0, twoA: 0 };
  const two = Math.max(0, best.extra - best.t), xp = best.extra - 2 * two, miss = best.t - xp - two;
  return { t: best.t, f: best.f, s: best.s, xp, xpa: xp + Math.max(0, miss), two, twoA: two };
}

/* ---------- One game ---------- */
// The key of a game, for its dice and the box scores kept for your games
const boxKey = (wk, gm) => `${wk}:${gm.h}:${gm.a}`;
const BOX_CACHE = new Map();
// The box score of a played game in week wk of world W: { h, a, teams: [{ id, st, ps }], gen } with the
// home team first. Your games: the stats as played. Others: worked out.
function gameBox(W, gm, wk) {
  if (!gm || gm.hs == null) return null;
  const kept = W.boxes && W.boxes[boxKey(wk, gm)];
  if (kept) return Object.assign({ h: gm.h, a: gm.a, gen: false }, kept);
  const key = `${W.seed}:${W.year}:${boxKey(wk, gm)}:${gm.hs}-${gm.as}`;
  if (BOX_CACHE.has(key)) return BOX_CACHE.get(key);
  const T = [boxTeam(W, gm.h), boxTeam(W, gm.a)];
  if (!T[0] || !T[1]) return null;
  const g = dice(hashSeed(`${W.seed}:box:${key}`)), pts = [gm.hs, gm.as], lv = boxLevelOf(W.schools[gm.h]);
  const off = [0, 1].map(i => boxOffense(g, T[i], T[1 - i], pts[i], pts[1 - i], lv));
  const teams = [0, 1].map(i => ({ id: T[i].id, st: off[i].st, ps: {} }));
  [0, 1].forEach(i => {
    boxGiveOff(g, T[i], off[i], teams[i].ps);
    boxGiveDef(g, T[1 - i], off[i], teams[1 - i].ps);
    boxGiveRet(g, T[1 - i], off[i], teams[1 - i].ps);
  });
  const box = { h: gm.h, a: gm.a, teams, gen: true };
  if (BOX_CACHE.size > 6000) BOX_CACHE.clear();
  BOX_CACHE.set(key, box);
  return box;
}
// One team's offense in a game: the team totals, and what the players will be given
function boxOffense(g, T, D, pts, opp, lv) {
  const L = BOX_LEVEL[lv], diff = clamp(((T.rating.off || 50) - (D.rating.def || 50)) / 8, -3, 3), P = boxParts(g, pts);
  // Snaps first, then what each one gained: a team that scores more gains more a play
  const eff = clamp((pts - 22) / 10, -2.2, 3.5);
  const share = clamp((BOX_PASS[T.off] || .52) + L.pass + (opp - pts) * .004 + g.n(0, .06), .15, .88);
  const plays = Math.max(45, Math.round(g.n(lv === "pro" ? 61 : 68, 5) + eff * 1.5 + (pts - opp) * .08));
  const sk = Math.max(0, Math.round(g.n(2.2 - diff * .35 + (D.def === "blz" ? .8 : 0), 1.2)));
  const pa = Math.max(5, Math.round(plays * share) - sk), ru = Math.max(12, plays - pa - sk);
  const ypa = clamp(L.ypa + diff * .3 + eff * .35 + g.n(0, .9), 3, 11.5), ypc = clamp(4.1 + diff * .22 + eff * .25 + g.n(0, .7) + (T.off === "gnp" || T.off === "opt" ? .35 : 0), 1.5, 7.5);
  const pc = Math.min(pa, Math.round(pa * clamp(.6 + diff * .025 + eff * .015 + g.n(0, .06), .33, .82)));
  const pass = Math.max(0, Math.round(pa * ypa)), rush = Math.round(ru * ypc), yds = pass + rush;
  const ints = Math.max(0, Math.round(g.n(pa * .025 - diff * .15, .8))), fum = Math.max(0, Math.round(g.n(.7 - diff * .1, .7)));
  // Touchdowns: through the air or on the ground, by style; now and then on defense (none here: the
  // other team's returners and defenders only keep their tackles and returns)
  const passTd = boxSplit(P.t, [share, 1 - share])[0];
  const drives = Math.max(8, Math.round(g.n(lv === "pro" ? 11 : 12, 1.3))), fga = P.f + (g.f() < .35 ? 1 : 0) + (g.f() < .08 ? 1 : 0);
  const punts = Math.max(0, drives - P.t - fga - ints - fum - 1);
  const d3 = Math.max(6, Math.round(g.n(13, 2.5))), d3c = Math.min(d3, Math.max(0, Math.round(d3 * clamp(.38 + diff * .04 + pts / 250 + g.n(0, .08), .1, .8))));
  const pen = Math.max(1, Math.round(g.n(6, 2))), st = { yds, rush, pass, fd: Math.max(3, Math.round(yds / 15 + P.t * .5 + g.n(0, 1.5))), d3, d3c, to: ints + fum, pen, penYds: pen * Math.max(4, Math.round(g.n(8, 1.5))), plays: pa + ru + sk };
  return { st, P, pass, rush, pa, pc, ru, sk, ints, fum, passTd, rushTd: P.t - passTd, fga, punts, lv, diff, pts, opp, off: T.off };
}
const boxAdd = (ps, pid, k, v) => { if (!pid || !v) return; const s = ps[pid] || (ps[pid] = {}); s[k] = LONG_STATS.has(k) ? Math.max(s[k] || 0, v) : (s[k] || 0) + v; };
// The offense's players: passing, rushing, receiving and kicking
function boxGiveOff(g, T, O, ps) {
  const d = T.depth, at = (pos, k) => (d[pos] || [])[k], o = pid => (boxPlayer(T, pid) || { o: 50 }).o, w = pid => clamp(Math.pow(Math.max(20, o(pid)) / 70, 2), .7, 1.3);
  // Passing: the starter, and his backup in a blowout
  const qb = at("QB", 0), qb2 = at("QB", 1), blow = Math.abs(O.pts - O.opp) >= 28 && qb2 ? .2 : 0;
  const [pa1, pa2] = boxSplit(O.pa, [1 - blow, blow]), [pc1, pc2] = boxSplit(O.pc, [1 - blow, blow]), [py1, py2] = boxSplit(O.pass, [1 - blow, blow]);
  [[qb, pa1, pc1, py1], [qb2, pa2, pc2, py2]].forEach(([pid, a, c, y]) => { boxAdd(ps, pid, "pa", a); boxAdd(ps, pid, "pc", c); boxAdd(ps, pid, "py", y); });
  for (let k = 0; k < O.ints; k++) boxAdd(ps, g.f() < blow ? qb2 : qb, "pi", 1);
  // Rushing: the backs, the quarterback (more in the option) and now and then a receiver
  const qbRun = O.off === "opt" ? .28 : O.off === "air" ? .06 : .1;
  const runners = [[at("RB", 0), (O.lv === "pro" ? .45 : .5) * w(at("RB", 0))], [at("RB", 1), O.lv === "pro" ? .27 : .22], [at("RB", 2), .05], [qb, qbRun], [at("WR", 0), .03], [qb2, blow * .3]].filter(x => x[0]);
  const car = boxSplit(O.ru, runners.map(x => x[1])), ry = boxSplit(Math.max(0, O.rush), runners.map((x, i) => car[i] * (x[0] === qb ? .9 : 1) * (.85 + g.f() * .3)));
  runners.forEach(([pid], i) => { boxAdd(ps, pid, "ru", car[i]); boxAdd(ps, pid, "ry", ry[i]); if (ry[i] > 0) boxAdd(ps, pid, "rl", Math.min(ry[i], Math.round(ry[i] * (.25 + g.f() * .35)) + 1)); });
  for (let k = 0; k < O.rushTd; k++) boxAdd(ps, runners[boxPick(g, car)][0], "rtd", 1);
  // Receiving: the catches go to the receivers, tight ends and backs by role and rating
  const targets = [[at("WR", 0), .27, 13], [at("WR", 1), .2, 12.5], [at("WR", 2), .13, 12], [at("WR", 3), .05, 11], [at("TE", 0), .14, 10.5], [at("TE", 1), .03, 9], [at("RB", 0), .1, 7.5], [at("RB", 1), .04, 7]]
    .filter(x => x[0]).map(x => [x[0], x[1] * w(x[0]) * (O.off === "air" && /^WR/.test((boxPlayer(T, x[0]) || {}).pos || "") ? 1.15 : 1), x[2]]);
  const rec = boxSplit(O.pc, targets.map(x => x[1])), rcy = boxSplit(Math.max(0, O.pass), targets.map((x, i) => rec[i] * x[2] * (.7 + g.f() * .6)));
  targets.forEach(([pid], i) => { boxAdd(ps, pid, "rec", rec[i]); boxAdd(ps, pid, "rcy", rcy[i]); if (rec[i]) boxAdd(ps, pid, "rcl", Math.min(rcy[i], Math.round(rcy[i] / rec[i] * (1 + g.f() * 1.6)))); });
  for (let k = 0; k < O.passTd; k++) { const i = boxPick(g, rcy); boxAdd(ps, targets[i] && targets[i][0], "rctd", 1); boxAdd(ps, g.f() < blow ? qb2 : qb, "ptd", 1); }
  // The kicker and the punter
  const K = at("K", 0) || qb, P = at("P", 0) || K;
  boxAdd(ps, K, "fga", O.fga); boxAdd(ps, K, "fgm", O.P.f); boxAdd(ps, K, "xpa", O.P.xpa); boxAdd(ps, K, "xpm", O.P.xp);
  if (O.P.f) boxAdd(ps, K, "fgl", clamp(Math.round(g.n(O.lv === "hs" ? 32 : 40, 8)), 20, O.lv === "hs" ? 52 : 58));
  if (O.punts) { const avg = BOX_LEVEL[O.lv].punt + g.n(0, 3); boxAdd(ps, P, "pu", O.punts); boxAdd(ps, P, "puy", Math.round(O.punts * avg)); boxAdd(ps, P, "pul", Math.round(avg + 6 + g.f() * 12)); }
}
// The defense against that offense: tackles, tackles for loss, sacks, interceptions, passes broken up
function boxGiveDef(g, T, O, ps) {
  const d = T.depth, list = [], add = (pos, k, wt) => { const pid = (d[pos] || [])[k]; if (pid && !list.some(x => x[0] === pid)) list.push([pid, wt, pos]); };
  [[0, .14], [1, .12], [2, .1], [3, .03]].forEach(([k, wt]) => add("LB", k, wt));
  [[0, .1], [1, .09], [2, .02]].forEach(([k, wt]) => add("S", k, wt));
  [[0, .08], [1, .07], [2, .03]].forEach(([k, wt]) => add("CB", k, wt));
  [[0, .065], [1, .055], [2, .05], [3, .045], [4, .02], [5, .015]].forEach(([k, wt]) => add("DL", k, wt));
  if (!list.length) return;
  const rush = list.map(([pid, wt, pos]) => (pos === "DL" ? 1 : pos === "LB" ? .45 : pos === "S" ? .08 : .04) * wt * Math.pow(Math.max(20, (boxPlayer(T, pid) || { o: 50 }).o) / 70, 2));
  // (the rest of the tackles go to players off this list: special teams, backups)
  const wsum = list.reduce((n, x) => n + x[1], 0), tk = boxSplit(Math.round((O.ru + O.pc) * (.9 + g.f() * .15)), list.map(x => x[1]).concat([Math.max(.12, 1.1 - wsum)]));
  list.forEach(([pid], i) => boxAdd(ps, pid, "tk", tk[i]));
  for (let k = 0; k < O.sk; k++) boxAdd(ps, list[boxPick(g, rush)][0], "sck", 1);
  const tfl = O.sk + Math.max(0, Math.round(g.n(3, 1.5)));
  for (let k = 0; k < tfl; k++) boxAdd(ps, list[boxPick(g, rush)][0], "tfl", 1);
  const cover = list.map(([, wt, pos]) => (pos === "CB" ? 1 : pos === "S" ? .8 : pos === "LB" ? .3 : .03) * wt);
  for (let k = 0; k < O.ints; k++) boxAdd(ps, list[boxPick(g, cover)][0], "int", 1);
  const pd = O.ints + Math.max(0, Math.round(g.n(O.pa * .07, 1.5)));
  for (let k = 0; k < pd; k++) boxAdd(ps, list[boxPick(g, cover)][0], "pd", 1);
}
// The other team's returners: kickoffs after each score, punts
function boxGiveRet(g, T, O, ps) {
  const kr = (T.depth.KR || [])[0] || (T.depth.RB || [])[1], pr = (T.depth.PR || [])[0] || (T.depth.WR || [])[0];
  const kicks = O.P.t + O.P.f + 1, prs = Math.round(O.punts * .5);
  if (kr && kicks) { boxAdd(ps, kr, "kr", kicks); boxAdd(ps, kr, "kry", Math.max(0, Math.round(kicks * g.n(21, 3)))); }
  if (pr && prs) { boxAdd(ps, pr, "pr", prs); boxAdd(ps, pr, "pry", Math.max(0, Math.round(prs * g.n(8, 4)))); }
}

/* ---------- Your games, as played ---------- */
// When your game ends (season.js recordMyGame): both teams' totals and every player's stats, with his
// name, so the box score stays as it was played. Kept for this season only.
function keepMyBox(gm, wk) {
  if (!S || !S.teams || !gm) return;
  const ti = id => S.teams.findIndex(t => t.id === id), out = { teams: [] };
  [gm.h, gm.a].forEach(id => {
    const t = S.teams[ti(id)];
    if (!t) return;
    const ps = {};
    t.players.forEach(p => { const st = S.ps[p.id]; if (st && Object.keys(st).length) ps[p.id] = Object.assign({ n: `${p.first}|${p.last}|${p.pos}` }, st); });
    out.teams.push({ id, st: clone(t.st), ps });
  });
  if (out.teams.length === 2) (SEASON.boxes = SEASON.boxes || {})[boxKey(wk, gm)] = out;
}
// A player in a box score: from the team's roster, or the name kept with your game
function boxWho(W, tm, pid) {
  const st = tm.ps[pid];
  if (st && st.n) { const [first, last, pos] = st.n.split("|"); return { id: pid, first, last, pos }; }
  return boxPlayer(boxTeam(W, tm.id), pid);
}

/* ---------- Weeks and seasons ---------- */
// Every game of a world's season, with its week: the schedule (college and the pros: postseason
// included), a high school's playoff rounds as weeks 11 to 14, and the other classes' seasons, played
// on paper when yours is over (SEASON.paper). Indexed by team, kept while the page is open.
const GAME_INDEX = new Map();
function hsPaperGames(W, cls) {
  const P = W.paper && W.paper[cls];
  if (!P) return [];
  const out = [], mk = (x, extra) => Object.assign({ h: x[0], a: x[1], hs: x[2], as: x[3], ot: x[4] || 0 }, extra);
  P.w.forEach((games, i) => games.forEach(x => out.push([mk(x, { paper: cls }), i + 1])));
  P.b.forEach((games, r) => games.forEach(x => out.push([mk(x, Object.assign({ paper: cls, po: r + 1 }, r === P.b.length - 1 ? { neutral: true, title: true } : {})), REGULAR_WEEKS + r + 1])));
  return out;
}
function worldGames(W) {
  const out = [];
  const hs = W.lvl !== "col" && W.lvl !== "pro";
  (W.weeks || []).forEach((wk, i) => { if (!hs || i < REGULAR_WEEKS) wk.games.forEach(gm => out.push([gm, i + 1])); });
  if (hs) {
    ((W.bracket && W.bracket.rounds) || []).forEach((r, k) => r.forEach(gm => out.push([gm, REGULAR_WEEKS + k + 1])));
    for (const cls in W.paper || {}) out.push(...hsPaperGames(W, cls));
  }
  return out;
}
function gameIndex(W) {
  const key = `${W.seed}:${W.year}:${W.week}:${W.phase}:${((W.bracket && W.bracket.rounds) || []).length}:${Object.keys(W.paper || {}).length}:${Object.keys(W.boxes || {}).length}`;
  const hit = GAME_INDEX.get(W.seed);
  if (hit && hit.key === key) return hit.by;
  const by = new Map();
  worldGames(W).forEach(x => { if (x[0].hs == null) return; [x[0].h, x[0].a].forEach(id => { if (!by.has(id)) by.set(id, []); by.get(id).push(x); }); });
  GAME_INDEX.set(W.seed, { key, by });
  return by;
}
// Every played game a team has had this season, with its week
const teamGames = (W, id) => gameIndex(W).get(id) || [];
// A played game by its week and teams (for the box score screen)
function findGame(W, wk, h, a) {
  const x = teamGames(W, h).find(([gm, w]) => w === wk && gm.h === h && gm.a === a);
  return x ? x[0] : null;
}
// The week a game is in
function gameWeek(W, gm) {
  const x = teamGames(W, gm.h).find(y => y[0] === gm || (y[0].a === gm.a && y[0].hs === gm.hs && y[0].as === gm.as && y[0].po === gm.po));
  return x ? x[1] : 0;
}
// A team's season so far: each player's totals (with games played), from every game's box score
const SEASON_CACHE = new Map();
function teamSeason(W, id) {
  const games = teamGames(W, id), key = `${W.seed}:${W.year}:${id}:${games.length}:${Object.keys(W.boxes || {}).length}`;
  if (SEASON_CACHE.has(key)) return SEASON_CACHE.get(key);
  const tot = {};
  games.forEach(([gm, wk]) => {
    const B = gameBox(W, gm, wk), tm = B && B.teams.find(t => t.id === id);
    if (!tm) return;
    for (const pid in tm.ps) {
      const st = tm.ps[pid], t = tot[pid] || (tot[pid] = { g: 0 });
      t.g++;
      for (const k in st) if (k !== "n") t[k] = LONG_STATS.has(k) ? Math.max(t[k] || 0, st[k]) : (t[k] || 0) + st[k];
      if (st.n && !t.n) t.n = st.n;
    }
  });
  if (SEASON_CACHE.size > 3000) SEASON_CACHE.clear();
  SEASON_CACHE.set(key, tot);
  return tot;
}
// One player's season so far (any team)
const playerSeason = (W, id, pid) => (id && W.schools[id] ? teamSeason(W, id)[pid] || null : null);

/* ---------- Stat leaders ---------- */
const LEAD_CATS = [["py", "Passing yards"], ["ptd", "Touchdown passes"], ["ry", "Rushing yards"], ["rtd", "Rushing touchdowns"], ["rec", "Catches"], ["rcy", "Receiving yards"],
  ["rctd", "Touchdown catches"], ["tk", "Tackles"], ["sck", "Sacks"], ["int", "Interceptions"], ["fgm", "Field goals"]];
// The top n in each category among teams ids: { cat: [[value, team id, player id, name, pos]] }
function statLeaders(W, ids, n) {
  const out = {};
  LEAD_CATS.forEach(([k]) => { out[k] = []; });
  ids.forEach(id => {
    const tot = teamSeason(W, id);
    for (const pid in tot) {
      const st = tot[pid];
      LEAD_CATS.forEach(([k]) => {
        if (!(st[k] > 0)) return;
        const L = out[k];
        if (L.length >= n && st[k] <= L[L.length - 1][0]) return;
        const who = st.n ? st.n.split("|") : (() => { const p = boxPlayer(boxTeam(W, id), pid); return p ? [p.first, p.last, p.pos] : ["", "", ""]; })();
        L.push([st[k], id, pid, `${who[0]} ${who[1]}`.trim(), who[2]]);
        L.sort((a, b) => b[0] - a[0]);
        if (L.length > n) L.pop();
      });
    }
  });
  return out;
}

/* ---------- Awards ---------- */
// What a season's stats are worth toward an award, on about the same scale as a few points of rating
function statScore(pos, st, games) {
  if (!st) return 0;
  const g = Math.max(1, games || st.g || 1), per = k => (st[k] || 0) / g;
  let v = 0;
  if (pos === "QB") v = per("py") / 25 + per("ptd") * 2.2 - per("pi") * 2 + per("ry") / 15 + per("rtd") * 2;
  else if (pos === "RB") v = per("ry") / 9 + per("rtd") * 2.5 + per("rcy") / 15;
  else if (pos === "WR" || pos === "TE") v = per("rcy") / 7.5 + per("rctd") * 3 + per("rec") * .3;
  else if (["DL", "LB", "CB", "S"].includes(pos)) v = per("tk") * .9 + per("sck") * 4 + per("int") * 6 + per("tfl") * 1.5 + per("pd") * 1;
  else if (pos === "K") v = per("fgm") * 3;
  return clamp(v, 0, 30);
}
// A season's line, for awards and their lists: "3,104 passing yards, 31 touchdown passes"
function seasonLine(st) {
  if (!st) return "";
  const n = numText, out = [];
  if ((st.py || 0) >= 200) out.push(`${n(st.py)} passing yards, ${plural(st.ptd || 0, "touchdown pass", "touchdown passes")}`);
  if ((st.ry || 0) >= 150) out.push(`${n(st.ry)} rushing yards, ${plural(st.rtd || 0, "rushing touchdown")}`);
  if ((st.rcy || 0) >= 150) out.push(`${plural(st.rec || 0, "catch", "catches")} for ${n(st.rcy)} yards, ${plural(st.rctd || 0, "touchdown")}`);
  if ((st.tk || 0) >= 15 || (st.sck || 0) >= 2 || (st.int || 0) >= 2) out.push([st.tk ? plural(st.tk, "tackle") : "", st.sck ? plural(st.sck, "sack") : "", st.int ? plural(st.int, "interception") : ""].filter(Boolean).join(", "));
  if ((st.fgm || 0) >= 3) out.push(`${st.fgm} of ${st.fga || st.fgm} field goals`);
  return out.slice(0, 2).join("; ");
}
// The best player of the game, for brackets and results: "Hill, 212 passing yards and 3 touchdowns"
function topPerformer(W, B, id) {
  const tm = B && B.teams.find(t => t.id === id);
  if (!tm) return "";
  let best = null;
  for (const pid in tm.ps) {
    const st = tm.ps[pid], p = boxWho(W, tm, pid);
    if (!p) continue;
    const v = (st.py || 0) / 2.5 + (st.ptd || 0) * 20 + (st.ry || 0) + (st.rtd || 0) * 20 + (st.rcy || 0) + (st.rctd || 0) * 20 + (st.sck || 0) * 25 + (st.int || 0) * 30 + (st.tk || 0) * 3;
    if (!best || v > best[0]) best = [v, p, st];
  }
  if (!best || !best[0]) return "";
  const [, p, st] = best, bits = [];
  if (st.py) bits.push(`${numText(st.py)} passing yards${st.ptd ? `, ${plural(st.ptd, "touchdown")}` : ""}`);
  else if (st.ry && st.ry >= (st.rcy || 0)) bits.push(`${numText(st.ry)} rushing yards${st.rtd ? `, ${plural(st.rtd, "touchdown")}` : ""}`);
  else if (st.rcy) bits.push(`${plural(st.rec, "catch", "catches")} for ${numText(st.rcy)} yards${st.rctd ? `, ${plural(st.rctd, "touchdown")}` : ""}`);
  else bits.push([st.tk ? plural(st.tk, "tackle") : "", st.sck ? plural(st.sck, "sack") : "", st.int ? plural(st.int, "interception") : ""].filter(Boolean).join(", "));
  return `${p.first} ${p.last}, ${bits[0]}`;
}
