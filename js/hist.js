// Friday to Sunday: each world's history (Milestone 10). Every program's record and titles since the
// world began, its last 15 seasons and its coaches, the rivalry series, the season's awards, and the
// record books of the programs you've coached. A season goes in once, in the year-end review, before
// the coaching carousel changes anyone's coach.
"use strict";

/* ---------- A world's history ---------- */
// W.hist: { p: { id: { y0 (its first season in the books), w, l, t, ch: [years], dt: [years], pw, pl (postseason wins and losses),
//   s: [[year, w, l, t, flags]] (the last 15), co: [[coach, first year, last year, w, l, t, you]] } },
//   rv: { "a|b": series (rivals.js) }, aw: [{ y, l: [[award, school, who, position, line, yours]] }],
//   rb: { id: { g: single games, s: seasons, c: careers } } }
// flags: C champions, F lost the final, Pn in the playoff with n wins, Bw or Bl a bowl won or lost,
// D the district, conference or division title
const HIST_SEASONS = 15, HIST_COACHES = 12, HIST_AWARD_YEARS = 50, RB_DEEP = 5;
const histOf = W => W.hist || (W.hist = { p: {}, rv: {}, aw: [], rb: {} });
const coachLabel = c => (c && c.last ? `${c.first ? `${c.first} ` : ""}${c.last}` : "");
function histSeasonEnd(res) {
  if (!SEASON || SEASON.histDone || !res || !SEASON.schools) return;
  SEASON.histDone = true;
  try { histPut(SEASON, res); } catch (e) { SEASON.histErr = String((e && e.stack) || e); if (typeof console !== "undefined") console.error(e); }
}
function histPut(W, res) {
  const H = histOf(W), lv = worldLvl(W), y = W.year, post = histPost(W, lv, res);
  for (const id in res) {
    const s = W.schools[id], r = res[id];
    if (!s || !r) continue;
    const P = H.p[id] || (H.p[id] = { y0: y, w: 0, l: 0, t: 0, ch: [], dt: [], pw: 0, pl: 0, s: [], co: [] }), t = r.t || 0, pg = post.rec[id] || [0, 0];
    P.w += r.w || 0; P.l += r.l || 0; P.t += t; P.pw += pg[0]; P.pl += pg[1];
    if (r.ch) P.ch.push(y);
    if (r.dt) P.dt.push(y);
    P.s.push([y, r.w || 0, r.l || 0, t, histFlags(post, id, r)]);
    if (P.s.length > HIST_SEASONS) P.s.splice(0, P.s.length - HIST_SEASONS);
    const nm = coachLabel(s.coach), last = P.co[P.co.length - 1];
    if (nm) {
      if (last && last[0] === nm && last[2] === y - 1) { last[2] = y; last[3] += r.w || 0; last[4] += r.l || 0; last[5] += t; if (isYou(s.coach)) last[6] = 1; }
      else P.co.push([nm, y, y, r.w || 0, r.l || 0, t, isYou(s.coach) ? 1 : 0]);
      if (P.co.length > HIST_COACHES) P.co.splice(0, P.co.length - HIST_COACHES);
    }
  }
  // The rivalry series (rivals.js)
  rvGamesIn(W).forEach(gm => {
    const r = rvPairIn(W, gm.h, gm.a);
    if (!r) return;
    const key = rvKey(gm.h, gm.a), o = H.rv[key] || (H.rv[key] = { a: 0, b: 0, t: 0, ly: null, lw: null, ls: "" });
    rvCount(o, key.split("|")[0], gm, y);
  });
  delete W.rvPaper;
  // Awards, and yours for your coach's page
  const aw = histAwards(W, lv, res);
  if (aw.length) { H.aw.push({ y, l: aw }); if (H.aw.length > HIST_AWARD_YEARS) H.aw.splice(0, H.aw.length - HIST_AWARD_YEARS); }
  if (typeof CAREER !== "undefined" && CAREER && !WORLD_FROM) aw.forEach(a => { if (a[5] && /^coy|^coach/.test(a[0])) (CAREER.honors = CAREER.honors || []).push([y, awardName(a[0])]); });
  // All-star teams and your players' honors, and coach of the year's XP (Milestone 13: media.js)
  if (W === SEASON && !WORLD_FROM && W.myId) { allStarTeams(W, lv, res); noteAwards(W, aw); }
  // Your program's season and career records
  const me = W.myId && W.schools[W.myId];
  if (me && isFull(me) && !WORLD_FROM) rbSeason(W, me);
}
// Postseason games, and how each program's postseason ended: { rec: { id: [w, l] }, how: { id: flags } }
function histPost(W, lv, res) {
  const rec = {}, how = {};
  const add = (id, win) => { const x = rec[id] || (rec[id] = [0, 0]); x[win ? 0 : 1]++; };
  if (lv === "col") {
    (W.weeks || []).slice(COL_POST - 1).forEach(wk => wk.games.forEach(gm => {
      if (!played(gm) || !(gm.post || gm.bowl)) return;
      const w = winnerOf(gm), l = loserOf(gm);
      add(w, true); add(l, false);
      if (gm.post) { if (gm.title) { how[w] = "C"; how[l] = "F"; } else how[l] = how[l] || "P"; }
      else { how[w] = "Bw"; how[l] = "Bl"; }
    }));
    // a playoff run's wins
    for (const id in how) if (how[id] === "P" || how[id] === "F") how[id] = how[id] === "F" ? "F" : `P${(rec[id] || [0])[0]}`;
    return { rec, how };
  }
  for (const id in res) {
    const r = res[id];
    if (!r.po) continue;
    const pw = Math.floor(r.pw || 0);
    rec[id] = [pw, r.ch ? 0 : 1];
    // (the last round: 4 rounds in high school; the pros' title game is the fourth round too)
    how[id] = r.ch ? "C" : (lv === "hs" ? pw === PLAYOFF_ROUNDS.length - 1 : W.post && histProFinal(W, id)) ? "F" : `P${pw}`;
  }
  return { rec, how };
}
const histProFinal = (W, id) => (W.weeks || []).some(wk => wk.games.some(gm => gm.title && played(gm) && loserOf(gm) === id));
const histFlags = (post, id, r) => `${post.how[id] || ""}${r.dt ? "D" : ""}`;
// "11-2. Conference champions. Lost in the playoff semifinals." from a season line
function histSeasonText(lv, x) {
  const [y, w, l, t, f] = x, bits = [`${y}: ${w}-${l}${t ? `-${t}` : ""}`], fl = f || "";
  if (/D/.test(fl)) bits.push(lv === "pro" ? "division champions" : lv === "col" ? "conference champions" : "district champions");
  if (/C/.test(fl)) bits.push(lv === "pro" ? `${PRO_BOWL} champions` : lv === "col" ? "national champions" : "state champions");
  else if (/F/.test(fl)) bits.push(lv === "pro" ? `lost the ${PRO_BOWL}` : lv === "col" ? "lost the national championship game" : "lost the state championship game");
  else if (/P(\d)/.test(fl)) { const n = +fl.match(/P(\d)/)[1]; bits.push(lv === "hs" ? `lost in the ${PLAYOFF_ROUNDS[n].toLowerCase()}` : `made the playoff${n ? `, won ${plural(n, "playoff game")}` : ""}`); }
  if (/Bw/.test(fl)) bits.push("won a bowl");
  if (/Bl/.test(fl)) bits.push("lost a bowl");
  return bits.join(", ") + ".";
}

/* ---------- Awards ---------- */
// Judged from a player's rating at his position and his team's season, since only your games keep
// player stats; a coach's from his season grade against expectations
// (a team's season counts, but a little: the best players on good teams win, not every player on the
// best team)
const AW_POS = { QB: 1.12, RB: 1.06, WR: 1.04, TE: .98, OL: .86, DL: .97, LB: .98, CB: .96, S: .95, K: .7, P: .65 }, AW_TEAM = .35;
// How much a season's stats count toward an award (boxgen.js statScore), beside rating and team success
const AW_STAT = .6;
const AW_OFF = new Set(["QB", "RB", "WR", "TE"]), AW_DEF = new Set(["DL", "LB", "CB", "S"]);
const teamScoreOf = r => (r.w || 0) - (r.l || 0) + 3 * Math.floor(r.pw || 0) + 6 * (r.ch || 0) + 2 * (r.dt || 0);
const AWARD_NAMES = { mvp: "Most Valuable Player", opoy: "Offensive Player of the Year", dpoy: "Defensive Player of the Year", roy: "Rookie of the Year", coach: "Coach of the Year" };
// "Class 3A Player of the Year", "FBS Coach of the Year", "Most Valuable Player"
function awardName(k) {
  const [kind, grp] = k.split(":");
  if (AWARD_NAMES[kind]) return AWARD_NAMES[kind];
  const who = kind === "poy" ? "Player of the Year" : "Coach of the Year";
  return CLASSES.includes(grp) ? `Class ${grp} ${who}` : DIVS[grp] ? `${DIVS[grp].name} ${who}` : who;
}
function histAwards(W, lv, res) {
  const out = [], ids = Object.keys(res).filter(id => W.schools[id]);
  const recLine = (s, r) => `${schoolName(s)} (${r.w}-${r.l}${r.t ? `-${r.t}` : ""})`;
  // A team's players: its own, or rebuilt as it stands
  const roster = s => (isFull(s) ? s.players : isPro(s.cls) ? proRoster(s).players : rosterAt(s, W.year).players);
  // (each candidate's season counts, from the box scores: boxgen.js)
  const stOf = (s, p) => playerSeason(W, s.id, p.id) || (s.id === W.myId && W.stats ? W.stats[p.id] : null);
  const player = (k, list, score) => {
    let best = null;
    list.forEach(([s, p, r]) => { let v = score(p, r); if (v == null) return; v += AW_STAT * statScore(p.pos, stOf(s, p)); if (!best || v > best[3]) best = [s, p, r, v]; });
    if (!best) return;
    const [s, p, r] = best, st = stOf(s, p), line = st ? seasonLine(st) || careerStatLine(st) : "";
    out.push([k, s.id, fullName(p), p.pos, `${posName(p.pos)}, ${recLine(s, r)}${line ? `. ${line}` : ""}`, s.id === W.myId ? 1 : 0]);
  };
  const coach = (k, list) => {
    const best = list.filter(id => res[id].g != null && W.schools[id].coach).sort((a, b) => res[b].g - res[a].g || res[b].w - res[a].w)[0];
    if (!best) return;
    const s = W.schools[best], r = res[best], e = W.exp && W.exp[best];
    out.push([k, best, `Coach ${coachLabel(s.coach)}`, "", `${recLine(s, r)}${e ? `, expected about ${plural(Math.round(e.w), "win")}` : ""}`, isYou(s.coach) ? 1 : 0]);
  };
  const cands = (teamIds, n) => teamIds.slice(0, n).flatMap(id => { const s = W.schools[id]; return roster(s).map(p => [s, p, res[id]]); });
  const byTeam = list => list.slice().sort((a, b) => teamScoreOf(res[b]) - teamScoreOf(res[a]));
  const pScore = w => (p, r) => ovr(p, p.pos) * (w[p.pos] || 1) + AW_TEAM * teamScoreOf(r);
  if (lv === "hs") CLASSES.forEach(cls => {
    const list = ids.filter(id => W.schools[id].cls === cls);
    if (!list.length) return;
    player(`poy:${cls}`, cands(byTeam(list), 4), pScore(AW_POS));
    coach(`coy:${cls}`, list);
  });
  else if (lv === "col") {
    const ranks = colRanks(COL_LAST);
    DIV_IDS.forEach(dv => {
      const list = ids.filter(id => divOf(W.schools[id]) === dv).sort((a, b) => ranks[a] - ranks[b]);
      if (!list.length) return;
      player(`poy:${dv}`, cands(list, 6), pScore(AW_POS));
      coach(`coy:${dv}`, list);
    });
  } else if (lv === "pro") {
    const all = cands(byTeam(ids), ids.length), mvpW = Object.assign({}, AW_POS, { QB: 1.16 });
    player("mvp", all, pScore(mvpW));
    const mvp = out.length ? out[out.length - 1][2] : "";
    player("opoy", all, (p, r) => (AW_OFF.has(p.pos) && fullName(p) !== mvp ? ovr(p, p.pos) * (p.pos === "QB" ? 1 : 1.03) + AW_TEAM * teamScoreOf(r) : null));
    player("dpoy", all, (p, r) => (AW_DEF.has(p.pos) ? ovr(p, p.pos) + AW_TEAM * teamScoreOf(r) : null));
    player("roy", all, (p, r) => (p.exp === 0 && p.pos !== "K" && p.pos !== "P" ? ovr(p, p.pos) * (AW_POS[p.pos] || 1) + AW_TEAM / 2 * teamScoreOf(r) : null));
    coach("coach", ids);
  }
  return out;
}
// The awards your program and your coach won this season, for the athletic director's review
function histHonorsFor(id) {
  if (!id || !SEASON || !SEASON.hist) return [];
  const last = SEASON.hist.aw[SEASON.hist.aw.length - 1];
  return last && last.y === SEASON.year ? last.l.filter(a => a[1] === id).map(a => `${awardName(a[0])}: ${a[2]}${a[3] ? `, ${posName(a[3]).toLowerCase()}` : ""}.`) : [];
}

/* ---------- Record books ---------- */
// The programs you've coached, from the day you arrived: single-game, season and career records, five deep
const RB_CATS = [["py", "Passing yards"], ["ptd", "Touchdown passes"], ["ry", "Rushing yards"], ["rtd", "Rushing touchdowns"], ["rec", "Catches"], ["rcy", "Receiving yards"],
  ["rctd", "Touchdown catches"], ["tk", "Tackles"], ["sck", "Sacks"], ["int", "Interceptions"], ["fgm", "Field goals"]];
const rbOf = (W, id) => { const H = histOf(W); return H.rb[id] || (H.rb[id] = { g: {}, s: {}, c: {} }); };
// A mark into a list, best first, five deep; a career mark replaces the same player's
function rbPut(list, e, byPlayer) {
  if (!(e[0] > 0)) return list;
  const out = (list || []).filter(x => !(byPlayer && x[3] === e[3]));
  out.push(e);
  return out.sort((a, b) => b[0] - a[0] || a[2] - b[2]).slice(0, RB_DEEP);
}
// After your game: each of your players' marks in it (season.js recordMyGame)
function rbGame(W, s, ps, opp) {
  if (!W || !s || !ps) return;
  try {
    const R = rbOf(W, s.id), vs = W.schools[opp] ? W.schools[opp].town : "";
    s.players.forEach(p => { const st = ps[p.id]; if (st) RB_CATS.forEach(([k]) => { if (st[k] > 0) R.g[k] = rbPut(R.g[k], [st[k], fullName(p), W.year, vs]); }); });
  } catch (e) { if (typeof console !== "undefined") console.error(e); }
}
// At the end of the season: season marks, and careers so far (this season added to what came before)
function rbSeason(W, s) {
  const R = rbOf(W, s.id);
  s.players.forEach(p => {
    const st = (W.stats || {})[p.id];
    if (!st) return;
    RB_CATS.forEach(([k]) => {
      if (st[k] > 0) R.s[k] = rbPut(R.s[k], [st[k], fullName(p), W.year]);
      const car = ((p.cs && p.cs[k]) || 0) + (st[k] || 0);
      if (car > 0) R.c[k] = rbPut(R.c[k], [car, fullName(p), W.year, p.id], true);
    });
  });
}
